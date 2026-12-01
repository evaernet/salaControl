<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Dosis;
use App\Models\Medicacion;
use App\Models\Paciente;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class MedicacionController extends Controller
{
    // El médico indica un medicamento. Empieza ahora.
    public function store(Request $request, Paciente $paciente)
    {
        $this->verificarInternado($request, $paciente);

        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'dosis' => ['required', 'string', 'max:60'],
            'via' => ['required', Rule::in(Medicacion::VIAS)],
            'cada_horas' => ['required', 'integer', Rule::in(Medicacion::FRECUENCIAS)],
            'dias' => ['nullable', 'integer', 'min:1', 'max:60'],
        ], [
            'nombre.required' => 'Ingresá el medicamento.',
            'dosis.required' => 'Ingresá la dosis.',
            'via.required' => 'Elegí la vía.',
            'via.in' => 'La vía no es válida.',
            'cada_horas.required' => 'Elegí cada cuántas horas.',
            'cada_horas.in' => 'La frecuencia no es válida.',
            'dias.min' => 'Los días tienen que ser al menos 1.',
            'dias.max' => 'Se pueden indicar hasta 60 días.',
            'max' => 'El texto es demasiado largo.',
        ]);

        $medicacion = $paciente->medicaciones()->create($datos + ['inicio' => now()->startOfMinute()]);

        return response()->json($medicacion, 201);
    }

    // Suspende la indicación (queda en el historial).
    public function suspender(Request $request, Medicacion $medicacion)
    {
        $this->verificarInternado($request, $medicacion->paciente);

        $medicacion->update(['suspendida' => now()]);

        return $medicacion;
    }

    // El enfermero o el médico registran qué pasó con una dosis: administrada, rechazada o suspendida.
    // Si ya estaba registrada, se corrige.
    public function registrarDosis(Request $request, Medicacion $medicacion)
    {
        $this->verificarInternado($request, $medicacion->paciente);

        $datos = $request->validate([
            'programada' => ['required', 'date_format:Y-m-d H:i'],
            'estado' => ['required', Rule::in(Dosis::ESTADOS)],
            'observacion' => ['nullable', 'string', 'max:200'],
        ], [
            'programada.required' => 'Falta el horario de la dosis.',
            'estado.required' => 'Elegí qué pasó con la dosis.',
            'estado.in' => 'El estado debe ser administrada, rechazada o suspendida.',
            'observacion.max' => 'La observación es demasiado larga.',
        ]);

        $programada = $medicacion->dosisProgramada(Carbon::createFromFormat('Y-m-d H:i', $datos['programada']));

        if (! $programada) {
            abort(422, 'Ese horario no corresponde a una dosis de esta indicación.');
        }

        if ($programada->greaterThan(now()->addHour())) {
            abort(422, 'Todavía falta más de una hora para esa dosis.');
        }

        $dosis = $medicacion->registros()->updateOrCreate(
            ['programada' => $programada],
            [
                'estado' => $datos['estado'],
                'observacion' => $datos['observacion'] ?? null,
                'hora_real' => now(),
                'user_id' => $request->user()->id,
            ],
        );

        return response()->json($dosis->load('user:id,nombre,apellido'), 201);
    }
}
