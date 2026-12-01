<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Paciente;
use App\Models\Pendiente;
use App\Models\Sala;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PaseController extends Controller
{
    // Pase de guardia de una sala: los internados, primero los más graves, con lo que hace falta
    // para entregar el turno. Se arma solo con lo que ya está cargado.
    public function show(Request $request, Sala $sala)
    {
        if (! $request->user()->puedeVerSala($sala)) {
            abort(403, 'No tenés acceso a esta sala.');
        }

        $orden = ['inestable' => 0, 'vigilar' => 1, 'estable' => 2];

        $pacientes = Paciente::whereNull('fecha_alta')
            ->whereIn('cama_id', $sala->camas()->pluck('id'))
            ->with([
                'cama',
                'ultimoControl',
                'controles' => fn ($query) => $query->where('fecha', '>=', now()->subDay()),
                'medicaciones.registros' => fn ($registros) => $registros->where('programada', '>=', now()->subDay()),
                'pendientes',
                'ultimaEvolucion.user:id,nombre,apellido',
            ])
            ->get()
            ->sortBy(fn ($paciente) => [$orden[$paciente->gravedad], $paciente->cama->numero])
            ->values();

        $pacientes->each(function ($paciente) {
            $activas = $paciente->medicaciones->filter->estaActiva()->values();
            $activas->each(fn ($medicacion) => $medicacion->setAttribute('agenda', $medicacion->agenda()));
            $paciente->setRelation('medicaciones', $activas);
        });

        return ['sala' => $sala->only('id', 'nombre'), 'generado' => now()->format('Y-m-d H:i'), 'pacientes' => $pacientes];
    }

    // El médico marca la gravedad y qué hacer si algo cambia.
    public function actualizar(Request $request, Paciente $paciente)
    {
        $this->verificarInternado($request, $paciente);

        $paciente->update($request->validate([
            'gravedad' => ['required', Rule::in(['estable', 'vigilar', 'inestable'])],
            'contingencia' => ['nullable', 'string', 'max:300'],
        ], [
            'gravedad.required' => 'Elegí la gravedad.',
            'gravedad.in' => 'La gravedad debe ser estable, vigilar o inestable.',
            'contingencia.max' => 'El texto es demasiado largo.',
        ]));

        return $paciente->only('id', 'gravedad', 'contingencia');
    }

    public function agregarPendiente(Request $request, Paciente $paciente)
    {
        $this->verificarInternado($request, $paciente);

        $datos = $request->validate(
            ['texto' => ['required', 'string', 'max:200']],
            ['texto.required' => 'Escribí el pendiente.', 'texto.max' => 'El pendiente es demasiado largo.'],
        );

        return response()->json($paciente->pendientes()->create($datos + ['user_id' => $request->user()->id]), 201);
    }

    // Tildar o destildar un pendiente (lo hace quien recibe la guardia).
    public function marcarPendiente(Request $request, Pendiente $pendiente)
    {
        $this->verificarInternado($request, $pendiente->paciente);

        $pendiente->update($request->validate(['hecho' => ['required', 'boolean']]));

        return $pendiente;
    }

    public function borrarPendiente(Request $request, Pendiente $pendiente)
    {
        $this->verificarInternado($request, $pendiente->paciente);

        $pendiente->delete();

        return response()->noContent();
    }
}
