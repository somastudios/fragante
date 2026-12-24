# La base y el servidor

Postgres en Supabase, proyecto `fragante`. La página nunca lee tablas: llama funciones, y cada una revisa quién pregunta.

```mermaid
flowchart LR
  P[Página] -->|vitrina, pedir, mi_pedido| B[(Base)]
  P -->|cobrar, comprobante| F[Funciones del servidor]
  F -->|orden de pago| M[Mercado Pago]
  M -->|aviso firmado| F
  F -->|aviso_cobro| B
  C[Panel] -->|panel_*, apartar, entregar| B
  B -->|pedido nuevo| F
  F -->|aviso al celular| C
```

## Lo que cuida la base, no la pantalla

| Regla | Dónde vive |
|---|---|
| Dos personas no se llevan el mismo decant | `apartar()` toma el frasco con candado; el nivel no puede quedar abajo de cero |
| El precio, el descuento y el regalo | `pedir()` los calcula; lo que mande la página no cuenta |
| Un envío repetido es el mismo pedido | `pedidos.llave` es única |
| Un pago no entra dos veces | `pagos.externo` es único y cada aviso se apunta en `avisos_cobro` |
| Un pago solo cuenta si cuadra | `aviso_cobro()` revisa monto, moneda y modo; la función del servidor revisa la firma y le vuelve a preguntar a Mercado Pago |
| El último uso de un código no se lo llevan dos | `pedir()` toma el código con candado |
| El premio del raspadito | Lo escoge `raspar()` antes de que la persona raspe |
| Una persona, un voto por frasco | `votos` es único por candidato y cliente; `votar()` pide nombre y WhatsApp |
| «El más pedido» | `vitrina()` lo cuenta de los últimos 30 días ya entregados, y con menos de cinco no dice nada |
| Quien trae a alguien recibe su código una sola vez | `vengo_de()` liga el pedido con la ficha del decant escaneado, `da_gracias()` hace el código y se apaga con `promos.trae_pct` en cero |
| Un ayudante no ve costos, ganancia ni cobros | `privado.solo_dueno()` dentro de cada función |
| Los datos viejos se borran | `privado.limpia()`, cada noche: clientes a los dos años sin pedir, comprobantes al año |

## Funciones del servidor

| Función | Qué hace | Quién la puede llamar |
|---|---|---|
| `cobrar` | Abre el pago de un pedido | Quien tenga la llave de ese pedido |
| `aviso-mercadopago` | Recibe los avisos de pago y revisa los que se quedaron abiertos | Mercado Pago, con su firma; la base, con la suya |
| `simulador-pago` | El pago de práctica | Cualquiera, y solo mueve cobros de práctica |
| `cobros` | Guarda y prueba la clave, devuelve pagos | El dueño |
| `comprobante` | Da la liga para subir un comprobante y borra los viejos | Quien tenga la llave de su pedido; la base |
| `equipo` | Entrar con una invitación, cambiar la contraseña con una liga, prender avisos | Quien tenga una invitación o una liga; el equipo |
| `avisar` | Manda los avisos al celular | La base |

## Cuentas del panel

Todas se crean con una invitación. Se hacen desde Ajustes, y la primera desde el SQL de Supabase:

```sql
select privado.nueva_invitacion('Nombre', 'dueno');                                          -- dura 7 días
select privado.nueva_clave((select id from public.equipo where rol = 'dueno' limit 1));      -- contraseña nueva, dura un día
```

Las dos regresan un código. La liga es `https://somastudios.github.io/fragante/panel/?invitacion=CÓDIGO` y sirve una vez.

## Agregar otra forma de cobro

Se escribe un archivo en `supabase/functions/_comun/` con la misma forma que `mercadopago.ts` (abrir, leer y devolver), se suma en `proveedores.ts` y se agrega su nombre a los `check` de `intentos_cobro` con una migración. Lo demás no se entera.
