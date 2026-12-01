<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cama;
use App\Models\Paciente;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PacienteController extends Controller
{
    // Búsqueda por nombre, apellido o documento (RF07). Trae internados y dados de alta.
    public function index(Request $request)
    {
        $texto = trim((string) $request->query('buscar', ''));

        if (mb_strlen($texto) < 2) {
            return [];
        }

        return Paciente::with('cama.sala')
            ->where(function ($query) use ($texto) {
                $query->where('apellido', 'like', "%{$texto}%")
                    ->orWhere('nombre', 'like', "%{$texto}%")
                    ->orWhere('numero_documento', 'like', "{$texto}%");
            })
            ->orderByDesc('fecha_ingreso')
            ->limit(50)
            ->get()
            ->each->setAppends([]);
    }

    // Datos de la última internación con ese documento, para no volver a cargarlos al reinternar.
    public function anterior(Request $request)
    {
        $paciente = Paciente::where('tipo_documento', $request->query('tipo', 'DNI'))
            ->where('numero_documento', $request->query('numero'))
            ->latest('fecha_ingreso')
            ->first();

        if (! $paciente) {
            abort(404, 'No hay internaciones anteriores con ese documento.');
        }

        if ($paciente->estaInternado()) {
            abort(422, "Ese paciente ya está internado en la cama {$paciente->cama?->numero}.");
        }

        return $paciente->setAppends([]);
    }

    // Ficha del paciente con su cama, sala, controles, medicación e internaciones anteriores.
    // Un paciente internado solo lo ve el personal de su sala; el historial de los dados de alta
    // lo puede consultar cualquier médico o enfermero, por si el paciente vuelve en otra sala.
    public function show(Request $request, Paciente $paciente)
    {
        $paciente->load([
            'cama.sala',
            'controles' => fn ($query) => $query->limit(20)->with('user:id,nombre,apellido'),
            'evoluciones' => fn ($query) => $query->limit(30)->with('user:id,nombre,apellido'),
            'pendientes',
            'medicaciones.registros' => fn ($registros) => $registros->where('programada', '>=', now()->subDay())->with('user:id,nombre,apellido'),
        ]);

        if ($paciente->estaInternado() && $paciente->cama) {
            $this->verificarAcceso($request, $paciente->cama);
        }

        $paciente->medicaciones->each(fn ($medicacion) => $medicacion->setAttribute('agenda', $medicacion->agenda()));
        $paciente->setAttribute('internaciones_anteriores', $paciente->otrasInternaciones());

        return $paciente;
    }

    // Interna un paciente en una cama libre.
    public function store(Request $request)
    {
        $datos = $request->validate(
            ['cama_id' => ['required', 'integer', 'exists:camas,id']] + $this->reglas(),
            ['cama_id.required' => 'Elegí una cama.'] + $this->mensajes(),
        );

        $cama = Cama::findOrFail($datos['cama_id']);
        $this->verificarAcceso($request, $cama);

        if (! $cama->estaDisponible()) {
            abort(422, 'La cama no está libre.');
        }

        $this->verificarDocumento($datos);

        $paciente = Paciente::create($datos + ['fecha_ingreso' => now()]);

        return response()->json($paciente->load('cama.sala'), 201);
    }

    // Corrige los datos del paciente (la cama se cambia aparte).
    public function update(Request $request, Paciente $paciente)
    {
        $this->verificarInternado($request, $paciente);

        $datos = $request->validate($this->reglas(), $this->mensajes());
        $this->verificarDocumento($datos, $paciente);
        $paciente->update($datos);

        return $paciente->load('cama.sala');
    }

    // Pasa al paciente a otra cama libre. La que deja queda en limpieza.
    public function cambiarCama(Request $request, Paciente $paciente)
    {
        $datos = $request->validate(
            ['cama_id' => ['required', 'integer', 'exists:camas,id']],
            ['cama_id.required' => 'Elegí la cama nueva.'],
        );

        $this->verificarInternado($request, $paciente);

        $nueva = Cama::findOrFail($datos['cama_id']);
        $this->verificarAcceso($request, $nueva);

        if (! $nueva->estaDisponible()) {
            abort(422, 'La cama elegida no está libre.');
        }

        DB::transaction(function () use ($paciente, $nueva) {
            $paciente->cama->update(['estado' => 'limpieza']);
            $paciente->update(['cama_id' => $nueva->id]);
        });

        return $paciente->fresh()->load('cama.sala');
    }

    // Da el alta. La cama queda en limpieza y el paciente pasa al historial.
    public function alta(Request $request, Paciente $paciente)
    {
        $this->verificarInternado($request, $paciente);

        DB::transaction(function () use ($paciente) {
            $paciente->update(['fecha_alta' => now()]);
            $paciente->cama->update(['estado' => 'limpieza']);
        });

        return $paciente->fresh()->load('cama.sala');
    }

    // El mismo documento no puede estar internado dos veces a la vez.
    private function verificarDocumento(array &$datos, ?Paciente $actual = null): void
    {
        if (empty($datos['numero_documento'])) {
            $datos['tipo_documento'] = null;
            $datos['numero_documento'] = null;

            return;
        }

        $datos['tipo_documento'] ??= 'DNI';

        $otro = Paciente::where('tipo_documento', $datos['tipo_documento'])
            ->where('numero_documento', $datos['numero_documento'])
            ->whereNull('fecha_alta')
            ->when($actual, fn ($query) => $query->where('id', '!=', $actual->id))
            ->with('cama')
            ->first();

        if ($otro) {
            abort(422, "Ya hay un paciente internado con ese documento (cama {$otro->cama?->numero}).");
        }
    }

    private function reglas(): array
    {
        return [
            'nombre' => ['required', 'string', 'max:80'],
            'apellido' => ['required', 'string', 'max:80'],
            'tipo_documento' => ['nullable', Rule::in(Paciente::DOCUMENTOS)],
            'numero_documento' => ['nullable', 'string', 'max:20', 'regex:/^[A-Za-z0-9.\-]+$/'],
            'fecha_nacimiento' => ['required', 'date', 'before_or_equal:today'],
            'peso' => ['nullable', 'numeric', 'min:0.3', 'max:200'],
            'diagnostico' => ['required', 'string', 'max:200'],
            'diagnosticos_base' => ['nullable', 'string', 'max:500'],
            'aislamiento' => ['required', Rule::in(Paciente::AISLAMIENTOS)],
            'alergias' => ['nullable', 'string', 'max:200'],
            'obra_social' => ['nullable', 'string', 'max:80'],
            'acompanante_parentesco' => ['nullable', 'string', 'max:30'],
            'acompanante' => ['nullable', 'string', 'max:120'],
            'acompanante_telefono' => ['nullable', 'string', 'max:40'],
        ];
    }

    private function mensajes(): array
    {
        return [
            'nombre.required' => 'Ingresá el nombre.',
            'apellido.required' => 'Ingresá el apellido.',
            'fecha_nacimiento.required' => 'Ingresá la fecha de nacimiento.',
            'fecha_nacimiento.date' => 'La fecha de nacimiento no es válida.',
            'fecha_nacimiento.before_or_equal' => 'La fecha de nacimiento no puede ser futura.',
            'peso.numeric' => 'El peso tiene que ser un número.',
            'peso.min' => 'El peso no es válido.',
            'peso.max' => 'El peso no es válido.',
            'diagnostico.required' => 'Ingresá el diagnóstico.',
            'aislamiento.required' => 'Elegí el tipo de aislamiento.',
            'aislamiento.in' => 'El tipo de aislamiento no es válido.',
            'tipo_documento.in' => 'El tipo de documento no es válido.',
            'numero_documento.regex' => 'El documento solo puede tener letras, números, puntos o guiones.',
            'max' => 'El texto es demasiado largo.',
        ];
    }
}
