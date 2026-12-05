'use client'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  ejemploPrefijo,
  horaMinuto,
  MAX_DIGITOS,
  MIN_DIGITOS,
  MINUTOS_RAPIDOS,
  mismasHoras,
  modoDisponible,
  pad2,
  padContador,
  PRESETS_HORAS,
  TODAS_LAS_HORAS,
  type EstadoCarpeta,
  type ModoNumeracion,
} from '@/lib/renombrador'
import { cn } from '@/lib/utils'
import { Equal, Eraser, Hash, ListOrdered, Shuffle } from 'lucide-react'
import { useState } from 'react'

const MODOS: {
  id: ModoNumeracion
  titulo: string
  desc: string
  icono: typeof Hash
}[] = [
  { id: 'anadir', titulo: 'Añadir', desc: 'A los que no tienen', icono: Hash },
  {
    id: 'quitar',
    titulo: 'Quitar',
    desc: 'A los que la tienen',
    icono: Eraser,
  },
  {
    id: 'renumerar',
    titulo: 'Renumerar',
    desc: 'Quitar y numerar todo',
    icono: ListOrdered,
  },
  {
    id: 'mantener',
    titulo: 'No tocar',
    desc: 'Solo cambiar títulos',
    icono: Equal,
  },
]

/** Campo de 2 cifras para un minuto (0-59). Solo guarda valores válidos. */
function CampoMinuto({
  valor,
  onValor,
  placeholder,
  className,
  titulo,
}: {
  /** null = valores distintos (se muestra vacío con el placeholder). */
  valor: number | null
  onValor: (m: number) => void
  placeholder?: string
  className?: string
  titulo?: string
}) {
  const [texto, setTexto] = useState<string | null>(null)
  const mostrado = texto ?? (valor === null ? '' : pad2(valor))
  return (
    <Input
      type="text"
      inputMode="numeric"
      maxLength={2}
      value={mostrado}
      placeholder={placeholder}
      title={titulo}
      aria-label={titulo}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, '').slice(0, 2)
        setTexto(t)
        if (t !== '' && Number(t) <= 59) onValor(Number(t))
      }}
      onBlur={() => setTexto(null)}
      className={cn('h-8 w-14 px-2 text-center font-mono tabular-nums', className)}
    />
  )
}

/** Campo para escribir a mano cuántas cifras tiene el contador (1-15). */
function CampoCifras({ valor, onValor }: { valor: number; onValor: (d: number) => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  return (
    <Input
      type="text"
      inputMode="numeric"
      maxLength={2}
      value={texto ?? String(valor)}
      title={`Cifras del contador (${MIN_DIGITOS}-${MAX_DIGITOS})`}
      aria-label="Cifras del contador"
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, '').slice(0, 2)
        setTexto(t)
        const n = Number(t)
        if (t !== '' && n >= MIN_DIGITOS && n <= MAX_DIGITOS) onValor(n)
      }}
      onBlur={() => setTexto(null)}
      className="h-8 w-14 px-2 text-center font-mono tabular-nums"
    />
  )
}

interface Props {
  modo: ModoNumeracion
  onModo: (m: ModoNumeracion) => void
  estado: EstadoCarpeta
  horas: number[]
  onHoras: (h: number[]) => void
  /** Minuto de cada hora (índice = hora, 24 valores). */
  minutos: number[]
  onMinutos: (m: number[]) => void
  digitos: number
  onDigitos: (d: number) => void
  /** Cifras mínimas del contador para que quepan todos los archivos (0 = no se numera). */
  cifrasNecesarias: number
  horaInicio: number | 'auto'
  onHoraInicio: (h: number | 'auto') => void
  aleatorio: boolean
  onAleatorio: (v: boolean) => void
  onMezclar: () => void
  deshabilitado: boolean
}

export function NumeracionCard({
  modo,
  onModo,
  estado,
  horas,
  onHoras,
  minutos,
  onMinutos,
  digitos,
  onDigitos,
  cifrasNecesarias,
  horaInicio,
  onHoraInicio,
  aleatorio,
  onAleatorio,
  onMezclar,
  deshabilitado,
}: Props) {
  const numera = modo === 'anadir' || modo === 'renumerar'
  const [porHora, setPorHora] = useState(false)
  const formato = { digitos }
  const ejemplo = ejemploPrefijo(formato, 0, 0)

  // Minuto común a las 24 horas (null si no todas tienen el mismo).
  const comun = minutos.every((m) => m === minutos[0]) ? (minutos[0] ?? 0) : null
  const verPorHora = porHora || comun === null
  // Un atajo (00/15/30/45) está activo si todas las horas marcadas lo usan.
  const rapidoActivo = (m: number) => horas.length > 0 && horas.every((h) => minutos[h] === m)

  const ponerMinutoATodas = (m: number) => onMinutos(minutos.map(() => m))
  const ponerMinutoAHora = (h: number, m: number) => onMinutos(minutos.map((x, i) => (i === h ? m : x)))

  const alternar = (h: number) =>
    onHoras(
      horas.includes(h)
        ? horas.filter((x) => x !== h)
        : [...horas, h].sort((a, b) => a - b)
    )

  let pista = ''
  if (modo === 'anadir') {
    pista =
      estado.numerados > 0
        ? `Ya hay ${estado.numerados} con numeración: se continúa desde ${padContador(estado.ultimoContador + 1, digitos)}, en la hora siguiente a las ${horaMinuto(estado.ultimaHora, estado.ultimoMinuto)}.`
        : `No hay numeración previa: empieza en ${padContador(0, digitos)} y tú eliges la hora inicial.`
  } else if (modo === 'renumerar') {
    pista =
      `Se quita la numeración actual y se vuelve a numerar todo desde ${padContador(0, digitos)}.`
  } else if (modo === 'quitar') {
    pista = `Solo se quita el prefijo «${ejemplo} » de los archivos que lo tengan.`
  } else {
    pista = 'No se añade ni se quita numeración. Solo se cambian los títulos.'
  }

  if (estado.extras > 0) {
    pista += ` Se incluyen ${estado.extras} de la carpeta extra y se moverán a la principal.`
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Hash className="size-4 text-amber-500" /> Numeración
        </CardTitle>
        <CardDescription className="text-xs">
          Prefijo «{ejemplo} » = contador + hora y minuto.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {MODOS.map((m) => {
            const activo = modo === m.id
            const libre = modoDisponible(m.id, estado) && !deshabilitado
            const Icono = m.icono
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={activo}
                disabled={!libre}
                onClick={() => onModo(m.id)}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-amber-500/30 disabled:cursor-not-allowed disabled:opacity-40',
                  activo
                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                    : 'hover:bg-muted'
                )}
              >
                <Icono
                  className={cn(
                    'size-4 shrink-0',
                    activo ? 'text-amber-600' : 'text-muted-foreground'
                  )}
                />
                <span className="min-w-0">
                  <span className="block text-sm leading-tight font-semibold">
                    {m.titulo}
                  </span>
                  <span className="block truncate text-[11px] leading-tight text-muted-foreground">
                    {m.desc}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        <p className="text-xs text-muted-foreground">{pista}</p>

        <fieldset
          disabled={!numera || deshabilitado}
          className="flex flex-col gap-3 transition-opacity disabled:opacity-45"
        >
          <div className="flex items-center justify-between">
            <Label className="text-xs tracking-wide text-muted-foreground uppercase">
              Horas a usar ({horas.length}/24)
            </Label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS_HORAS.map((p) => {
              const activo = mismasHoras(horas, p.horas)
              return (
                <Button
                  key={p.id}
                  type="button"
                  size="xs"
                  variant={activo ? 'default' : 'outline'}
                  onClick={() => onHoras(p.horas)}
                  className={
                    activo ? 'bg-amber-500 text-white hover:bg-amber-500' : ''
                  }
                >
                  {p.etiqueta}
                </Button>
              )
            })}
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {TODAS_LAS_HORAS.map((h) => {
              const activa = horas.includes(h)
              return (
                <label
                  key={h}
                  className={cn(
                    'flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 font-mono text-sm tabular-nums transition-colors select-none',
                    activa
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'hover:bg-muted'
                  )}
                >
                  <Checkbox
                    checked={activa}
                    onCheckedChange={() => alternar(h)}
                    className="data-[state=checked]:border-amber-500! data-[state=checked]:bg-amber-500! data-[state=checked]:text-white!"
                  />
                  {pad2(h)}
                </label>
              )
            })}
          </div>

          <div className="flex flex-col gap-2">
            <Label className="text-xs tracking-wide text-muted-foreground uppercase">
              Minutos
            </Label>

            <div className="flex flex-wrap items-center gap-1.5">
              {MINUTOS_RAPIDOS.map((m) => {
                const activo = rapidoActivo(m)
                return (
                  <Button
                    key={m}
                    type="button"
                    size="xs"
                    variant={activo ? 'default' : 'outline'}
                    onClick={() => ponerMinutoATodas(m)}
                    className={cn('font-mono tabular-nums', activo && 'bg-amber-500 text-white hover:bg-amber-500')}
                    title={`Usar el minuto ${pad2(m)} en todas las horas`}
                  >
                    {pad2(m)}
                  </Button>
                )
              })}
              <span className="px-1 text-xs text-muted-foreground">otro:</span>
              <CampoMinuto
                valor={comun}
                onValor={ponerMinutoATodas}
                placeholder="mixto"
                titulo="Minuto (0-59) para todas las horas"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="minuto-por-hora" className="cursor-pointer text-sm">
                Minuto distinto en cada hora
              </Label>
              <Switch
                id="minuto-por-hora"
                checked={verPorHora}
                disabled={comun === null}
                onCheckedChange={setPorHora}
                className="data-[state=checked]:border-amber-500! data-[state=checked]:bg-amber-500!"
              />
            </div>

            {verPorHora && (
              <div className="grid grid-cols-3 gap-x-2 gap-y-1.5 rounded-xl border bg-muted/30 p-2">
                {horas.length === 0 && (
                  <p className="col-span-3 text-xs text-muted-foreground">Marca alguna hora para ajustar su minuto.</p>
                )}
                {horas.map((h) => (
                  <div key={h} className="flex items-center gap-1 font-mono text-sm tabular-nums">
                    <span className="w-6 text-right">{pad2(h)}</span>
                    <span className="text-muted-foreground">:</span>
                    <CampoMinuto
                      valor={minutos[h] ?? 0}
                      onValor={(m) => ponerMinutoAHora(h, m)}
                      titulo={`Minuto de la hora ${pad2(h)}`}
                      className="w-full min-w-0"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs tracking-wide text-muted-foreground uppercase">
              Hora inicial
            </Label>

            <div className="grid grid-cols-4 gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={horaInicio === 'auto' ? 'default' : 'outline'}
                onClick={() => onHoraInicio('auto')}
                className={cn('col-span-4 h-auto min-h-8 py-1 whitespace-normal', horaInicio === 'auto' && 'bg-amber-500 text-white hover:bg-amber-500')}
              >
                {modo === 'anadir' && estado.ultimaHora >= 0
                  ? `Automática (continúa tras las ${horaMinuto(estado.ultimaHora, estado.ultimoMinuto)})`
                  : 'Automática (la primera hora marcada)'}
              </Button>

              {horas.map((h) => {
                const activo = horaInicio === h
                return (
                  <Button
                    key={h}
                    type="button"
                    size="xs"
                    variant={activo ? 'default' : 'outline'}
                    aria-pressed={activo}
                    onClick={() => onHoraInicio(activo ? 'auto' : h)}
                    title={`Empezar en la ${horaMinuto(h, minutos[h] ?? 0)}`}
                    className={cn('font-mono tabular-nums', activo && 'bg-amber-500 text-white hover:bg-amber-500')}
                  >
                    {horaMinuto(h, minutos[h] ?? 0)}
                  </Button>
                )
              })}
            </div>
            {horas.length === 0 && (
              <p className="text-xs text-muted-foreground">Marca al menos una hora para poder elegir la inicial.</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="aleatorio" className="cursor-pointer">
              Orden aleatorio
            </Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={onMezclar}
                disabled={!aleatorio}
                title="Volver a mezclar el orden"
              >
                <Shuffle /> Mezclar
              </Button>
              <Switch
                id="aleatorio"
                checked={aleatorio}
                onCheckedChange={onAleatorio}
                className="data-[state=checked]:border-amber-500! data-[state=checked]:bg-amber-500!"
              />
            </div>
          </div>
        </fieldset>

        <fieldset disabled={deshabilitado} className="flex flex-col gap-2 border-t pt-3 disabled:opacity-45">
          <Label className="text-xs tracking-wide text-muted-foreground uppercase">
            Cifras del contador ({ejemplo})
          </Label>
          <div className="flex flex-wrap items-center gap-1.5">
            {Array.from({ length: 6 }, (_, i) => i + 4).map((d) => {
              const activo = digitos === d
              return (
                <Button
                  key={d}
                  type="button"
                  size="xs"
                  variant={activo ? 'default' : 'outline'}
                  aria-pressed={activo}
                  onClick={() => onDigitos(d)}
                  title={`Contador de ${d} cifra${d === 1 ? '' : 's'}: hasta ${10 ** d - 1}`}
                  className={cn('w-7 px-0 font-mono tabular-nums', activo && 'bg-amber-500 text-white hover:bg-amber-500')}
                >
                  {d}
                </Button>
              )
            })}
            <span className="px-1 text-xs text-muted-foreground">otro:</span>
            <CampoCifras valor={digitos} onValor={onDigitos} />
          </div>
          {numera && cifrasNecesarias > digitos && (
            <p className="text-xs font-medium text-red-600">
              Con {digitos} cifra{digitos === 1 ? '' : 's'} no caben todos los vídeos: hacen falta al menos {cifrasNecesarias}.{' '}
              <button
                type="button"
                onClick={() => onDigitos(cifrasNecesarias)}
                className="underline underline-offset-2"
              >
                Usar {cifrasNecesarias}
              </button>
            </p>
          )}
        </fieldset>
      </CardContent>
    </Card>
  )
}
