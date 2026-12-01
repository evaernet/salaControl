<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Paciente;
use Illuminate\Http\Request;

class EvolucionController extends Controller
{
    // El médico escribe la evolución del día.
    public function store(Request $request, Paciente $paciente)
    {
        $this->verificarInternado($request, $paciente);

        $datos = $request->validate(
            ['texto' => ['required', 'string', 'max:5000']],
            ['texto.required' => 'Escribí la evolución.', 'texto.max' => 'La evolución es demasiado larga.'],
        );

        $evolucion = $paciente->evoluciones()->create($datos + [
            'fecha' => now(),
            'user_id' => $request->user()->id,
        ]);

        return response()->json($evolucion->load('user:id,nombre,apellido'), 201);
    }
}
