import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { supabase } from './supabase';

type Fila = { fecha: string; fin: string; precio: number | null };
type Periodo = 'semana' | 'pasada' | 'mes' | 'anio';

const dinero = (n: number) => `$${n.toLocaleString('es-MX')}`;
const citasTexto = (n: number) => (n === 1 ? '1 cita' : `${n} citas`);
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MESES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const OPCIONES: [Periodo, string][] = [['semana', 'Semana'], ['pasada', 'Anterior'], ['mes', 'Mes'], ['anio', 'Año']];
const TITULOS: Record<Periodo, string> = { semana: 'Esta semana', pasada: 'Semana pasada', mes: 'Este mes', anio: 'Este año' };
const AZUL = '#0a84ff';
const ICONOS = {
  semana: ['today-outline', '#0a84ff'], anterior: ['time-outline', '#6366f1'], mes: ['calendar-outline', '#10b981'],
  mesanterior: ['calendar-clear-outline', '#f59e0b'], anio: ['stats-chart-outline', '#ec4899'], total: ['wallet-outline', '#64748b'],
} as const;

const precio = (f: Fila) => Number(f.precio ?? 0);
const sumar = (lista: Fila[]) => lista.reduce((t, f) => t + precio(f), 0);
const terminada = (f: Fila) => new Date(f.fin).getTime() <= Date.now();

// Ganancias del negocio con estilo de cartera
export default function Ganancias({ s, negocio }: { s: any; negocio: number }) {
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [fallo, setFallo] = useState('');
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [barra, setBarra] = useState<number | null>(null);

  useEffect(() => {
    // Supabase entrega hasta 1000 filas por consulta: se piden por partes
    async function cargar() {
      const todas: Fila[] = [];
      for (let desde = 0; ; desde += 1000) {
        const { data, error } = await supabase.from('citas').select('fecha, fin, precio')
          .eq('negocio_id', negocio).eq('estado', 'confirmada').order('id').range(desde, desde + 999);
        if (error) return setFallo(error.message);
        todas.push(...(data as unknown as Fila[]));
        if (data.length < 1000) break;
      }
      setFilas(todas);
    }
    cargar();
  }, [negocio]);

  if (fallo) return <Text style={s.textoCancelar}>No se pudieron cargar las ganancias: {fallo}</Text>;
  if (!filas) return <ActivityIndicator />;

  const hoy = new Date();
  const y = hoy.getFullYear();
  const m = hoy.getMonth();
  // La semana empieza el lunes
  const lunes = hoy.getDate() - ((hoy.getDay() + 6) % 7);
  const rangos: Record<Periodo | 'mesPasado', [Date, Date]> = {
    semana: [new Date(y, m, lunes), new Date(y, m, lunes + 7)],
    pasada: [new Date(y, m, lunes - 7), new Date(y, m, lunes)],
    mes: [new Date(y, m, 1), new Date(y, m + 1, 1)],
    mesPasado: [new Date(y, m - 1, 1), new Date(y, m, 1)],
    anio: [new Date(y, 0, 1), new Date(y + 1, 0, 1)],
  };
  const entre = ([a, b]: [Date, Date]) => filas.filter(f => new Date(f.fecha) >= a && new Date(f.fecha) < b);

  const delPeriodo = entre(rangos[periodo]);
  const hechas = delPeriodo.filter(terminada);
  const pendientes = delPeriodo.filter(f => !terminada(f));

  // Barras: días de la semana, semanas del mes o meses del año
  const etiquetas = periodo === 'anio' ? MESES
    : periodo === 'mes' ? ['1-7', '8-14', '15-21', '22-28', '29+'].slice(0, new Date(y, m + 1, 0).getDate() > 28 ? 5 : 4)
    : DIAS;
  const posicion = (f: Fila) => {
    const d = new Date(f.fecha);
    if (periodo === 'anio') return d.getMonth();
    if (periodo === 'mes') return Math.floor((d.getDate() - 1) / 7);
    return (d.getDay() + 6) % 7;
  };
  const barras = etiquetas.map((etiqueta, i) => ({
    etiqueta,
    hecho: sumar(hechas.filter(f => posicion(f) === i)),
    pendiente: sumar(pendientes.filter(f => posicion(f) === i)),
  }));
  const maximo = Math.max(1, ...barras.map(b => b.hecho + b.pendiente));
  const elegida = barra === null ? null : barras[barra];

  // El mes en que más se vendió, contando solo citas terminadas
  const porMes: Record<string, number> = {};
  filas.filter(terminada).forEach(f => {
    const d = new Date(f.fecha);
    const clave = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    porMes[clave] = (porMes[clave] ?? 0) + precio(f);
  });
  const mejor = Object.entries(porMes).sort((a, b) => b[1] - a[1])[0];

  const tarjeta = [s.tarjeta, { borderRadius: 24, padding: 18 }];
  const texto = s.titulo.color;
  const suave = s.gris.color;

  function renglon(icono: keyof typeof ICONOS, titulo: string, lista: Fila[], ultimo = false) {
    const listas = lista.filter(terminada);
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: ultimo ? 0 : 0.5, borderColor: s.tarjeta.borderColor }}>
        <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: ICONOS[icono][1] + '1F', borderWidth: 1, borderColor: ICONOS[icono][1] + '33', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={ICONOS[icono][0]} size={20} color={ICONOS[icono][1]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: texto, fontSize: 16, fontWeight: '600' }}>{titulo}</Text>
          <Text style={{ color: suave, fontSize: 13 }}>{citasTexto(listas.length)}</Text>
        </View>
        <Text style={{ color: texto, fontSize: 17, fontWeight: '700' }}>{dinero(sumar(listas))}</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 16 }}>
      {/* Selector de periodo */}
      <View style={[s.tarjeta, { flexDirection: 'row', padding: 4, borderRadius: 14, gap: 4 }]}>
        {OPCIONES.map(([id, nombre]) => (
          <Pressable key={id} onPress={() => { setPeriodo(id); setBarra(null); }}
            style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: periodo === id ? AZUL : 'transparent' }}>
            <Text style={{ color: periodo === id ? '#fff' : suave, fontWeight: '600', fontSize: 13 }}>{nombre}</Text>
          </Pressable>
        ))}
      </View>

      {/* Tarjeta principal */}
      <View style={{ backgroundColor: '#1c1c1e', borderRadius: 24, padding: 22, gap: 6, borderWidth: 0.5, borderColor: '#3a3a3c' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: '#aeaeb2', fontSize: 15 }}>{TITULOS[periodo]}</Text>
          <Ionicons name="wallet" size={22} color="#fff" />
        </View>
        <Text style={{ color: '#fff', fontSize: 42, fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>{dinero(sumar(hechas))}</Text>
        <Text style={{ color: '#aeaeb2', fontSize: 14 }}>MXN en {citasTexto(hechas.length)} {hechas.length === 1 ? 'terminada' : 'terminadas'}</Text>
        {pendientes.length > 0 && (
          <Text style={{ color: '#30d158', fontSize: 14, fontWeight: '600' }}>Por atender: {dinero(sumar(pendientes))} en {citasTexto(pendientes.length)}</Text>
        )}
      </View>

      {/* Gráfica */}
      <View style={[...tarjeta, { gap: 12 }]}>
        <Text style={{ color: suave, fontSize: 14 }}>
          {elegida ? `${periodo === 'anio' ? new Date(y, barra!, 1).toLocaleDateString('es-MX', { month: 'long' }) : elegida.etiqueta}: ${dinero(elegida.hecho)}${elegida.pendiente ? ` y ${dinero(elegida.pendiente)} por atender` : ''}` : 'Toca una barra para ver el monto'}
        </Text>
        <View style={{ flexDirection: 'row', gap: periodo === 'anio' ? 5 : 10 }}>
          {barras.map((b, i) => (
            <Pressable key={i} onPress={() => setBarra(barra === i ? null : i)} style={{ flex: 1, gap: 6 }}
              accessibilityLabel={`${b.etiqueta}: ${dinero(b.hecho)}`}>
              <View style={{ height: 130, justifyContent: 'flex-end', opacity: barra === null || barra === i ? 1 : 0.35 }}>
                <View style={{ height: (b.pendiente / maximo) * 130, backgroundColor: AZUL, opacity: 0.35, borderRadius: 6 }} />
                <View style={{ height: b.hecho ? Math.max(4, (b.hecho / maximo) * 130) : 0, backgroundColor: AZUL, borderRadius: 6 }} />
                {!b.hecho && !b.pendiente && <View style={{ height: 4, borderRadius: 2, backgroundColor: s.tarjeta.borderColor }} />}
              </View>
              <Text style={{ color: suave, fontSize: 11, textAlign: 'center' }} numberOfLines={1}>{b.etiqueta}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Resumen */}
      <Text style={s.subtitulo}>Resumen</Text>
      <View style={[...tarjeta, { paddingVertical: 6 }]}>
        {renglon('semana', 'Esta semana', entre(rangos.semana))}
        {renglon('anterior', 'Semana pasada', entre(rangos.pasada))}
        {renglon('mes', 'Este mes', entre(rangos.mes))}
        {renglon('mesanterior', 'Mes pasado', entre(rangos.mesPasado))}
        {renglon('anio', 'Este año', entre(rangos.anio))}
        {renglon('total', 'Desde el inicio', filas, true)}
      </View>

      {mejor && (
        <View style={[...tarjeta, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <Ionicons name="trophy-outline" size={26} color="#f59e0b" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: suave, fontSize: 13 }}>Tu mejor mes</Text>
            <Text style={{ color: texto, fontSize: 16, fontWeight: '600' }}>{new Date(Number(mejor[0])).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}</Text>
          </View>
          <Text style={{ color: texto, fontSize: 18, fontWeight: '700' }}>{dinero(mejor[1])}</Text>
        </View>
      )}

      <Text style={s.gris}>Se calcula con el precio de cada cita al reservar. No descuenta comisiones.</Text>
    </View>
  );
}