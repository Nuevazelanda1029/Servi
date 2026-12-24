// Descarga los iconos 3D de Microsoft (Fluent Emoji, licencia MIT) a assets/iconos
const fs = require('fs');

const ICONOS = {
  servicios: 'Hammer and wrench',
  viaje: 'Automobile',
  comida: 'Hamburger',
  tienda: 'Shopping bags',
  entrega: 'Package',
  citas: 'Calendar',
  favoritos: 'Red heart',
  cercanos: 'Round pushpin',
  negocio: 'Convenience store',
  ayuda: 'Speech balloon',
};

(async () => {
  fs.mkdirSync('assets/iconos', { recursive: true });
  for (const [archivo, nombre] of Object.entries(ICONOS)) {
    const corto = nombre.toLowerCase().replace(/ /g, '_');
    const url = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/${encodeURIComponent(nombre)}/3D/${corto}_3d.png`;
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`error ${r.status}`);
      fs.writeFileSync(`assets/iconos/${archivo}.png`, Buffer.from(await r.arrayBuffer()));
      console.log('Listo:', archivo);
    } catch (e) {
      console.log('FALLÓ:', archivo, e.message);
    }
  }
})();
