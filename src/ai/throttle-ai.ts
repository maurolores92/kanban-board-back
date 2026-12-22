import { Throttle } from '@nestjs/throttler'

/** Cada pedido a la IA consume cuota del proveedor. */
export const ThrottleAi = () => Throttle({ default: { limit: 10, ttl: 60_000 } })
