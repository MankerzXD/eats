import { NextResponse } from 'next/server';
import OpenAI from 'openai';

interface OrderToOptimize {
  id: string;
  order_number: number;
  customer_name: string;
  delivery_address?: string;
  delivery_lat: number;
  delivery_lng: number;
  created_at: string;
  total_amount?: number;
}

interface OptimizeRequest {
  branch_lat: number;
  branch_lng: number;
  branch_name?: string;
  orders: OrderToOptimize[];
}

export async function POST(req: Request) {
  try {
    const body: OptimizeRequest = await req.json();
    const { branch_lat, branch_lng, orders } = body;

    if (!branch_lat || !branch_lng || !orders || !Array.isArray(orders) || orders.length === 0) {
      return NextResponse.json(
        { error: 'Faltan coordenadas de la sucursal o lista de pedidos válida' },
        { status: 400 }
      );
    }

    // Filter valid order coordinates
    const validOrders = orders.filter(
      (o) => typeof o.delivery_lat === 'number' && typeof o.delivery_lng === 'number'
    );

    if (validOrders.length === 0) {
      return NextResponse.json(
        { error: 'Ningún pedido tiene coordenadas geográficas válidas' },
        { status: 400 }
      );
    }

    if (validOrders.length === 1) {
      // Single order trivial route
      const singleOrder = validOrders[0];
      const geometry = await getOsrmRoute(branch_lng, branch_lat, [
        [singleOrder.delivery_lng, singleOrder.delivery_lat],
      ]);

      return NextResponse.json({
        success: true,
        ordered_order_ids: [singleOrder.id],
        route_geometry: geometry?.geometry || null,
        total_distance_meters: geometry?.distance || 0,
        total_duration_seconds: geometry?.duration || 0,
        ai_optimized: false,
      });
    }

    // 1. Build coordinates for OSRM: index 0 is branch, 1..N are orders
    // OSRM expects: longitude,latitude
    const allCoords = [
      `${branch_lng},${branch_lat}`,
      ...validOrders.map((o) => `${o.delivery_lng},${o.delivery_lat}`),
    ].join(';');

    let osrmMatrix: { distances?: number[][]; durations?: number[][] } | null = null;

    try {
      const tableUrl = `https://router.project-osrm.org/table/v1/driving/${allCoords}?annotations=distance,duration`;
      const tableRes = await fetch(tableUrl, {
        headers: { 'User-Agent': 'MankerzEats/1.0' },
      });
      if (tableRes.ok) {
        osrmMatrix = await tableRes.json();
      }
    } catch (osrmErr) {
      console.warn('OSRM Table service failed, using Haversine fallback:', osrmErr);
    }

    // 2. Decide ordering: OpenAI if available, else Greedy Nearest Neighbor
    let orderedOrderIds: string[] = [];
    let aiOptimized = false;

    const apiKey = process.env.OPENAI_API_KEY;

    if (apiKey && apiKey.trim() !== '') {
      try {
        const openai = new OpenAI({ apiKey });
        const ordersDataForPrompt = validOrders.map((o, idx) => {
          const waitMinutes = Math.round(
            (Date.now() - new Date(o.created_at).getTime()) / (1000 * 60)
          );
          const distanceFromBranch =
            osrmMatrix?.distances?.[0]?.[idx + 1] ??
            calculateHaversine(branch_lat, branch_lng, o.delivery_lat, o.delivery_lng) * 1000;

          return {
            order_id: o.id,
            order_number: o.order_number,
            customer_name: o.customer_name,
            wait_minutes: waitMinutes,
            distance_from_branch_meters: Math.round(distanceFromBranch),
            lat: o.delivery_lat,
            lng: o.delivery_lng,
          };
        });

        const prompt = `Eres un despachador logístico experto para un SaaS gastronómico.
Dado el punto de partida (la sucursal del restaurante en lat: ${branch_lat}, lng: ${branch_lng}) y la siguiente lista de pedidos pendientes con sus tiempos de espera y distancias:

${JSON.stringify(ordersDataForPrompt, null, 2)}

Calcula la secuencia óptima de entrega para el repartidor.
Criterios obligatorios:
1. Minimiza el recorrido y los desvíos geométricos lógicos.
2. Prioriza equitativamente pedidos con mayor tiempo de espera (si un pedido lleva mucho tiempo esperando, debe tener prioridad a menos que cause un desvío absurdo).
3. Devuelve estrictamente un objeto JSON con la propiedad "ordered_order_ids" que sea un array de strings con los IDs en el orden exacto de entrega (primera parada, segunda, etc.). Todos los IDs provistos deben estar incluidos una sola vez.`;

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'Responde exclusivamente en formato JSON válido.',
            },
            { role: 'user', content: prompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.2,
        });

        const content = completion.choices[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          if (Array.isArray(parsed.ordered_order_ids) && parsed.ordered_order_ids.length > 0) {
            // Validate that returned IDs match original set
            const validSet = new Set(validOrders.map((o) => o.id));
            const filtered = parsed.ordered_order_ids.filter((id: string) => validSet.has(id));
            // Add any missing IDs to the end
            for (const o of validOrders) {
              if (!filtered.includes(o.id)) {
                filtered.push(o.id);
              }
            }
            orderedOrderIds = filtered;
            aiOptimized = true;
          }
        }
      } catch (aiErr) {
        console.warn('OpenAI optimization failed, falling back to OSRM distance sort:', aiErr);
      }
    }

    // Fallback: Greedy Nearest Neighbor routing using OSRM distances (or Haversine)
    if (orderedOrderIds.length === 0) {
      orderedOrderIds = solveNearestNeighbor(branch_lat, branch_lng, validOrders, osrmMatrix);
      aiOptimized = false;
    }

    // 3. Obtain polyline geometry for full route
    const orderedStopsCoords: [number, number][] = orderedOrderIds.map((id) => {
      const ord = validOrders.find((o) => o.id === id)!;
      return [ord.delivery_lng, ord.delivery_lat];
    });

    const routeData = await getOsrmRoute(branch_lng, branch_lat, orderedStopsCoords);

    return NextResponse.json({
      success: true,
      ordered_order_ids: orderedOrderIds,
      route_geometry: routeData?.geometry || null,
      total_distance_meters: routeData?.distance || 0,
      total_duration_seconds: routeData?.duration || 0,
      ai_optimized: aiOptimized,
    });
  } catch (error: any) {
    console.error('Error in /api/optimize-route:', error);
    return NextResponse.json(
      { error: 'Error interno al optimizar la ruta', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Solves route ordering using greedy nearest neighbor
 */
function solveNearestNeighbor(
  startLat: number,
  startLng: number,
  orders: OrderToOptimize[],
  osrmMatrix: { distances?: number[][] } | null
): string[] {
  const unvisited = [...orders];
  const orderedIds: string[] = [];

  let currentLat = startLat;
  let currentLng = startLng;

  while (unvisited.length > 0) {
    let bestIndex = 0;
    let minDistance = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const target = unvisited[i];
      let dist: number;

      // Check if we can use OSRM matrix
      if (orderedIds.length === 0 && osrmMatrix?.distances?.[0]) {
        const orderOriginalIdx = orders.findIndex((o) => o.id === target.id);
        dist = osrmMatrix.distances[0][orderOriginalIdx + 1] ?? Infinity;
      } else {
        dist = calculateHaversine(currentLat, currentLng, target.delivery_lat, target.delivery_lng);
      }

      // Priority bonus for older orders: reduce effective distance by 5% per 10 min waiting
      const waitMinutes = (Date.now() - new Date(target.created_at).getTime()) / (1000 * 60);
      const waitFactor = Math.max(0.5, 1 - (waitMinutes / 60) * 0.3);
      const score = dist * waitFactor;

      if (score < minDistance) {
        minDistance = score;
        bestIndex = i;
      }
    }

    const selected = unvisited.splice(bestIndex, 1)[0];
    orderedIds.push(selected.id);
    currentLat = selected.delivery_lat;
    currentLng = selected.delivery_lng;
  }

  return orderedIds;
}

/**
 * Calculates straight line distance in km
 */
function calculateHaversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Calls OSRM route service to retrieve GeoJSON geometry, distance, and duration
 */
async function getOsrmRoute(
  startLng: number,
  startLat: number,
  stopsCoords: [number, number][]
): Promise<{ geometry: any; distance: number; duration: number } | null> {
  try {
    const coordsString = [
      `${startLng},${startLat}`,
      ...stopsCoords.map(([lng, lat]) => `${lng},${lat}`),
    ].join(';');

    const url = `https://router.project-osrm.org/route/v1/driving/${coordsString}?overview=full&geometries=geojson`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'MankerzEats/1.0' },
    });

    if (!res.ok) return null;

    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      return {
        geometry: data.routes[0].geometry,
        distance: data.routes[0].distance,
        duration: data.routes[0].duration,
      };
    }
    return null;
  } catch (err) {
    console.error('OSRM route fetch failed:', err);
    return null;
  }
}
