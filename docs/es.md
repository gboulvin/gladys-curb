# Curb

Monitores de energía Curb: potencia en directo por hogar y circuito.

## Instalación

Pasos: 1. En Gladys, abra **Integraciones** y la tienda de integraciones externas. 2. Busque **Curb** y pulse **Instalar**. 3. Espere a que arranque el contenedor.

## Configuración

Abra la pestaña **Configuración** e introduzca su **usuario** y **contraseña** de Curb, además del **ID de cliente de API** y el **secreto de cliente** que proporciona Curb. **Probar la conexión** los comprueba; guarde y lance la búsqueda de dispositivos. El intervalo de actualización (mínimo un minuto) y el umbral de consumo alto (en vatios) son opcionales.

## Uso

Cada ubicación de Curb aparece como un dispositivo llamado `Curb <ubicación>`, con su consumo, producción y potencia neta en vatios, y una medida de potencia por circuito. Los valores vienen de la nube de Curb (requiere internet y una cuenta Curb; no hay modo local).

## Escenas y paneles

- **Disparador** _Consumo alto_: se activa una vez cuando el consumo de una ubicación supera el umbral configurado (variables: ubicación, potencia, umbral).
- **Acción** _Actualizar mediciones de Curb_: lee la nube ahora, para una ubicación o todas (salidas: ubicaciones, consumo).
- **Widget** _Potencia Curb_: consumo y producción en directo por ubicación, con botón de actualización.

## Ayuda

Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-curb/issues).
