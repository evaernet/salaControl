<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Paciente extends Model
{
    const AISLAMIENTOS = ['ninguno', 'contacto', 'gotitas', 'aereo'];

    const DOCUMENTOS = ['DNI', 'Pasaporte', 'Otro'];

    protected $fillable = [
        'cama_id', 'nombre', 'apellido', 'tipo_documento', 'numero_documento', 'fecha_nacimiento', 'peso', 'diagnostico', 'diagnosticos_base',
        'aislamiento', 'gravedad', 'contingencia', 'alergias', 'obra_social', 'acompanante_parentesco', 'acompanante', 'acompanante_telefono', 'fecha_ingreso', 'fecha_alta',
    ];

    // Las alertas viajan siempre con el paciente.
    protected $appends = ['alertas'];

    protected $casts = [
        'cama_id' => 'integer',
        'fecha_nacimiento' => 'date:Y-m-d',
        'peso' => 'float',
        // Sin zona horaria: la app las muestra tal cual (hora de Argentina).
        'fecha_ingreso' => 'datetime:Y-m-d H:i',
        'fecha_alta' => 'datetime:Y-m-d H:i',
    ];

    public function cama()
    {
        return $this->belongsTo(Cama::class);
    }

    // Del más nuevo al más viejo.
    public function controles()
    {
        return $this->hasMany(Control::class)->orderByDesc('fecha');
    }

    public function ultimoControl()
    {
        return $this->hasOne(Control::class)->latestOfMany('fecha');
    }

    // Las más nuevas primero.
    public function medicaciones()
    {
        return $this->hasMany(Medicacion::class)->orderByDesc('inicio');
    }

    // Las más nuevas primero.
    public function evoluciones()
    {
        return $this->hasMany(Evolucion::class)->orderByDesc('fecha');
    }

    public function ultimaEvolucion()
    {
        return $this->hasOne(Evolucion::class)->latestOfMany('fecha');
    }

    // Primero los que faltan hacer.
    public function pendientes()
    {
        return $this->hasMany(Pendiente::class)->orderBy('hecho')->orderBy('id');
    }

    // Las otras internaciones del mismo paciente: por documento, o si no tiene,
    // por nombre, apellido y fecha de nacimiento.
    public function otrasInternaciones()
    {
        $query = self::where('id', '!=', $this->id);

        if ($this->numero_documento) {
            $query->where('tipo_documento', $this->tipo_documento)->where('numero_documento', $this->numero_documento);
        } else {
            $query->where('nombre', $this->nombre)
                ->where('apellido', $this->apellido)
                ->whereDate('fecha_nacimiento', $this->fecha_nacimiento);
        }

        return $query->with('cama.sala')->orderByDesc('fecha_ingreso')->get()->each->setAppends([]);
    }

    public function estaInternado(): bool
    {
        return $this->fecha_alta === null;
    }

    // Avisos para el personal, calculados con los datos del momento:
    // fiebre o temperatura baja en el último control, control atrasado
    // (más de 6 horas, son 4 por día), dosis que pasaron hace más de una hora
    // sin registrar y medicación en su último día.
    public function getAlertasAttribute(): array
    {
        if (! $this->estaInternado()) {
            return [];
        }

        $alertas = [];
        $control = $this->ultimoControl;

        if ($control && $control->temperatura >= 38) {
            $alertas[] = 'Fiebre: '.$this->grados($control->temperatura);
        }

        if ($control && $control->temperatura < 36) {
            $alertas[] = 'Temperatura baja: '.$this->grados($control->temperatura);
        }

        $ultimo = $control?->fecha ?? $this->fecha_ingreso;
        if ($ultimo->lessThan(now()->subHours(6))) {
            $alertas[] = 'Control de temperatura pendiente';
        }

        foreach ($this->medicaciones as $medicacion) {
            $vencidas = $medicacion->dosisVencidas();
            if ($vencidas) {
                $alertas[] = "Dosis sin registrar: {$medicacion->nombre} ".end($vencidas)->format('H:i');
            }

            if ($medicacion->estaActiva() && $medicacion->fin()?->lessThan(now()->addDay())) {
                $alertas[] = "Último día de {$medicacion->nombre}";
            }
        }

        return $alertas;
    }

    private function grados(float $temperatura): string
    {
        return number_format($temperatura, 1, ',', '').' °C';
    }
}
