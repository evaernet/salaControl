<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Medicacion extends Model
{
    const VIAS = ['Oral', 'Endovenosa', 'Intramuscular', 'Subcutánea', 'Inhalatoria', 'Tópica'];

    const FRECUENCIAS = [4, 6, 8, 12, 24];

    protected $table = 'medicaciones';

    protected $fillable = ['nombre', 'dosis', 'via', 'cada_horas', 'dias', 'inicio', 'suspendida'];

    protected $casts = [
        'cada_horas' => 'integer',
        'dias' => 'integer',
        'inicio' => 'datetime:Y-m-d H:i',
        'suspendida' => 'datetime:Y-m-d H:i',
    ];

    public function paciente()
    {
        return $this->belongsTo(Paciente::class);
    }

    // Cuándo termina el tratamiento (null = sin fecha de fin).
    public function fin()
    {
        return $this->dias ? $this->inicio->copy()->addDays($this->dias) : null;
    }

    public function estaActiva(): bool
    {
        return ! $this->suspendida && (! $this->fin() || $this->fin()->isFuture());
    }

    // Lo registrado de cada dosis (no se llama "dosis" porque esa columna es la cantidad indicada).
    public function registros()
    {
        return $this->hasMany(Dosis::class);
    }

    // Horarios de las dosis entre dos momentos: inicio, inicio + cada_horas, etc.
    public function horarios($desde, $hasta): array
    {
        $hasta = $this->fin() && $this->fin()->lessThan($hasta) ? $this->fin() : $hasta;
        $paso = $this->cada_horas * 3600;
        $numero = max(0, (int) ceil($this->inicio->diffInSeconds($desde, false) / $paso));

        $horarios = [];
        for ($momento = $this->inicio->copy()->addSeconds($numero * $paso); $momento->lessThan($hasta); $momento->addSeconds($paso)) {
            $horarios[] = $momento->copy()->startOfMinute();
        }

        return $horarios;
    }

    // Si una fecha coincide con una dosis de esta indicación (con un minuto de margen), la devuelve exacta.
    public function dosisProgramada($momento)
    {
        $paso = $this->cada_horas * 3600;
        $numero = (int) round($this->inicio->diffInSeconds($momento, false) / $paso);
        $exacta = $this->inicio->copy()->addSeconds($numero * $paso)->startOfMinute();

        $fuera = $numero < 0 || ($this->fin() && ! $exacta->lessThan($this->fin()));

        return ! $fuera && abs($exacta->diffInSeconds($momento)) <= 60 ? $exacta : null;
    }

    // Las dosis de las últimas 24 horas (las mismas que revisa la alerta) y las próximas 12, con lo que pasó en cada una.
    public function agenda(): array
    {
        if ($this->suspendida) {
            return [];
        }

        $registradas = $this->registros->keyBy(fn ($dosis) => $dosis->programada->format('Y-m-d H:i'));

        return array_map(function ($horario) use ($registradas) {
            $registro = $registradas->get($horario->format('Y-m-d H:i'));

            return [
                'programada' => $horario->format('Y-m-d H:i'),
                'estado' => $registro?->estado ?? 'pendiente',
                'hora_real' => $registro?->hora_real?->format('Y-m-d H:i'),
                'registrada_por' => $registro?->user ? "{$registro->user->nombre} {$registro->user->apellido}" : null,
            ];
        }, $this->horarios(now()->subDay(), now()->addHours(12)));
    }

    // Dosis de las últimas 24 horas que pasaron hace más de una hora sin registrarse.
    public function dosisVencidas(): array
    {
        if ($this->suspendida) {
            return [];
        }

        $registradas = $this->registros->map(fn ($dosis) => $dosis->programada->format('Y-m-d H:i'))->all();

        return array_values(array_filter(
            $this->horarios(now()->subDay(), now()->subHour()),
            fn ($horario) => ! in_array($horario->format('Y-m-d H:i'), $registradas),
        ));
    }
}
