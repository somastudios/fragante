# Entrega

La página, el panel, la base y los cobros funcionan de punta a punta. Para abrir al público faltan un dominio, cinco minutos en teléfonos de verdad y que el negocio confirme sus frascos.

## Verlo en 30 segundos

```
npm install
npm run dev
```

1. Abre `http://127.0.0.1:5173/?simulado` en una ventana y `http://127.0.0.1:5173/panel/?simulado` en otra. Es la base completa corriendo en el navegador, con datos de ejemplo.
2. En la página mantén el dedo en «Mantén para servir», guarda el decant, pide y paga en línea.
3. En el panel el pedido aparece solo y el frasco bajó los mililitros que serviste.

`?intro` repite la gota. También hay una vista previa privada con los dos teléfonos juntos; la liga está en el chat.

## Lo que falta, y quién lo hace

| Paso | Quién | Cuánto |
|---|---|---|
| **Publicar.** Escoger dominio, correr `SITIO=https://el-dominio npm run build` y subir lo que quede en `dist/` a cualquier hosting estático | SOMA | 15 min |
| **Probarla en un iPhone y en un Android de gama media:** que corra fluida, que vibre, que el líquido siga la inclinación y que los avisos lleguen | SOMA | 10 min |
| **Mandarle al negocio su liga de dueño:** `https://el-dominio/panel/?invitacion=CÓDIGO`. El código se hace en el SQL de Supabase con `select privado.nueva_invitacion('Nombre', 'dueno');`, sirve una vez y dura 7 días | SOMA | 2 min |
| **Pasar Supabase al plan Pro** cuando empiecen las ventas de verdad. El gratis se puede pausar si pasa una semana con poco uso y no trae respaldos. Mientras tanto, el panel baja una copia en Excel | SOMA y el negocio | 5 min |
| **Cerrar el registro abierto** en Supabase: Authentication, Sign In / Providers, apagar «Allow new users to sign up». Las cuentas del panel se crean con invitación. Quien se registre por su cuenta no ve nada, pero así ni entra | SOMA | 1 min |
| **Contar los frascos.** El panel los pone uno por uno: se arrastra el nivel y se apunta lo que costó. Hasta entonces la página dice que los mililitros son de ejemplo | El negocio | 10 min |
| **Confirmar el color** de los 17 que vienen en frasco opaco (abajo) | El negocio | 10 min |
| **Cobros.** Banco, CLABE y titular para transferencias. Para tarjeta, OXXO y SPEI, dos cosas que se copian de Mercado Pago; el panel dice dónde está cada una | El negocio | 10 min |
| **Leer el aviso de privacidad** y los mensajes de WhatsApp, y cambiar lo que no suene a ellos | El negocio | 5 min |

Si el dueño olvida su contraseña, SOMA le hace una liga nueva con la consulta que viene en `docs/base.md`. A los ayudantes se la hace el dueño desde el panel.

## Qué se probó, con números

| Qué | Resultado | Cómo repetirlo |
|---|---|---|
| Servirse con toques, pedir, pagar en el simulador, verlo en el panel y que baje el nivel | Pasa: 5 ml servidos, el frasco bajó de 61 a 56 | `node pruebas/punta.mjs pagar` |
| Mandarlo por WhatsApp sin enviarlo | Pasa: el pedido se guarda antes de abrir WhatsApp | `node pruebas/punta.mjs whatsapp` |
| Dos personas por el último decant | Contra el servidor de verdad, dos pedidos se apartaron en el mismo milisegundo: uno entró y el otro recibió «Ya no alcanza» | `pruebas/en-vivo-dos.sql` |
| Reglas de la base | 229 de 229 | `npm run pruebas` |
| Funciones del servidor | 26 de 26 | `node pruebas/funciones.mjs` |
| El servidor de verdad, por internet | 37 de 37 en compra, cobro y panel; 13 de 13 en invitación y contraseña | `pruebas/en-vivo.sql`, `en-vivo-acceso.sql` |
| La página y el panel en un navegador, contra el servidor de verdad | Pasan los cinco recorridos: cuenta con invitación, encender cobros, compra (el pedido cayó en el panel en 1.8 s, se pagó en modo de prueba y el frasco bajó de 60 a 55), transferencia con comprobante, y un perfume nuevo desde una foto cruda | `node pruebas/navegador-real.mjs` |
| Alguien sin permiso intenta leer o cambiar algo | 326 intentos, ninguna puerta abierta | `node pruebas/permisos.mjs` |
| Peso antes de poder usarla | 151 KB de 400 (la intro son 496 KB aparte) | `node pruebas/peso.mjs` |
| Lo principal en un celular con 4G lenta | 1.06 s de 2.5 | El mismo |
| Trabajo del procesador por cuadro, con 33 perfumes | Computadora: 5.5 ms de 16.7. Celular de gama media: 15.9 ms de 33.3 | `node pruebas/ritmo.mjs` |
| Del toque a la respuesta, con el procesador a la cuarta parte | Lo más lento, 61 ms más un cuadro. El tope era 100 | `node pruebas/respuesta.mjs` |
| La unión de la intro con la página | De 115 cuadros, ninguno cambia más de 1.33 veces lo que sus vecinos: no hay corte | `node pruebas/union.mjs` |
| Los cinco finales y el raro | Los seis terminan vacíos y el nivel sube lo servido | `pulido/los-finales-en-tira.jpg` |
| Letra y espacio en diez anchos, de 320 a 2560 px | Nada se sale, nada se encima, ninguna viuda, en la página y en el panel | `node pruebas/letra.mjs` |
| Comprar con puro teclado, con movimiento reducido, sin WebGL y dentro de Instagram | Pasa en los cuatro | `node pruebas/acceso.mjs` |

## Lo que no se pudo probar aquí

- **La tarjeta de video de un teléfono.** Esta máquina no tiene, así que los cuadros por segundo reales no están medidos. Si un teléfono no alcanza, la página baja la resolución sola antes que los cuadros.
- **Un cobro real con Mercado Pago.** Hace falta la cuenta del negocio. Su servidor sí contestó, y rechazó como debe una clave inventada. Todo lo demás se probó contra un simulador que manda los avisos dobles, tarde, sin firma y con otro monto.
- **Los avisos en un teléfono real.** El cifrado da exactamente lo del ejemplo de la norma y Google contestó al aviso de prueba.
- **Safari y el Instagram de verdad.** Se probó con Chromium y con el navegador de Instagram imitado.
- **La página ya publicada en su dominio.** Se probó desde esta máquina contra el servidor de verdad; falta verla en el hosting que se escoja, sobre todo que se instale el panel y que lleguen los avisos.

## Por confirmar con el negocio

- **Precio:** los 33 lo tienen, sale de sus fichas.
- **Mililitros:** los 33 son de ejemplo. En 8 se calcularon viendo la foto: Hawas Ice, Boss Bottled Tonic, Club de Nuit Woman, 9PM, 9AM Dive, 9AM Pour Femme, 9PM Pour Femme y Yellow Diamond.
- **Costo:** ninguno lo tiene. Sin él no hay ganancia por frasco.
- **Color por confirmar (17):** Odyssey Mega, Odyssey Mandarin Sky, Club de Nuit Urban Man Elixir, Fakhar Black, Hawas Malibu, Legend Red, 212 VIP Black, The One Gold, Yara, Yara Moi, 9PM Night Out, 212 Men, Bad Boy Cobalt, Cloud, Invictus Parfum, The Most Wanted EDP Intense y Le Male Elixir. En Le Beau Le Parfum, Eros Flame y Good Girl Blush el color sale de reseñas y no de la foto.
- **Notas que no coinciden entre fuentes:** The Most Wanted EDP Intense (también hay que confirmar que sea esa versión), Yara, Yara Moi, Odyssey Mandarin Sky, 212 NYC, The One Gold, Light Blue, Acqua di Giò Profondo Parfum y Hawas Malibu. El detalle está en `datos/perfumes.json`.
- **Cuatro tapas de espejo** se retocaron porque reflejaban a una persona.

## Cómo quedó, calificado

Se calificó viendo las tiras de `pulido/`. La primera ronda es la página recién hecha; la cuarta, esta.

| | Ronda 1 | Ronda 4 | Por qué |
|---|---|---|---|
| Asombro | 8 | 9 | La gota se suelta con su hilo, lo que echas hace subir el perfume, el mensaje del regalo sale limpiando el vaho |
| Materia | 6 | 9 | Los frascos ya giran sin desgarrarse y los letreros son de papel |
| Movimiento | 7 | 9 | La intro en cámara lenta ya no da tironcitos y nada se corta de golpe |
| Respuesta | sin medir | 9 | Todo abajo de 100 ms |
| Letra y espacio | 5 | 9 | Había textos encimados y viudas; ya no hay en ningún ancho |
| Uniones | 6 | 9 | Medida cuadro por cuadro |
| Estados | 7 | 9 | Vacío, agotado, sin resultados, sin señal, comprobante y pago rechazado tienen su pantalla |
| Ligereza | 6 | 8 | Cambiar de perfume pasó de 187 a 16 ms por cuadro. No llega a 9 hasta verla en un teléfono de verdad |

## La siguiente idea

**Que el decant se descuente del frasco completo.** Si alguien compró un decant de Yara y en 30 días quiere el frasco, lo que pagó se le toma a cuenta. Quita el miedo a gastar en probar y lleva a la venta más grande. Antes hay que hacer la cuenta con lo que gana el negocio en cada frasco, y por eso no se construyó. Se puede probar esta semana sin programar nada: con un código a mano para los próximos diez que pregunten por un completo.
