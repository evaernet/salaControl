<?php

namespace Tests\Feature;

use App\Models\Paciente;
use App\Models\Sala;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class HistorialTest extends TestCase
{
    use RefreshDatabase;

    private Sala $sala;

    protected function setUp(): void
    {
        parent::setUp();

        $this->sala = Sala::create(['nombre' => 'Aislamiento']);
        $this->sala->camas()->create(['numero' => 1]);
        $this->sala->camas()->create(['numero' => 2]);
    }

    public function test_internar_con_documento_y_no_repetirlo_mientras_esta_internado(): void
    {
        Sanctum::actingAs(User::factory()->medico()->create());

        $this->postJson('/api/pacientes', $this->datos(['cama_id' => $this->cama(1), 'numero_documento' => '50123456']))
            ->assertCreated()
            ->assertJsonPath('tipo_documento', 'DNI')
            ->assertJsonPath('numero_documento', '50123456');

        $this->postJson('/api/pacientes', $this->datos(['cama_id' => $this->cama(2), 'numero_documento' => '50123456']))
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Ya hay un paciente internado con ese documento (cama 1).');
    }

    public function test_sin_documento_se_puede_internar(): void
    {
        Sanctum::actingAs(User::factory()->medico()->create());

        $this->postJson('/api/pacientes', $this->datos(['cama_id' => $this->cama(1), 'tipo_documento' => 'DNI', 'numero_documento' => '']))
            ->assertCreated()
            ->assertJsonPath('tipo_documento', null)
            ->assertJsonPath('numero_documento', null);
    }

    public function test_datos_de_la_internacion_anterior_para_reinternar(): void
    {
        $this->internacion(['numero_documento' => '50123456', 'alergias' => 'Penicilina', 'fecha_alta' => now()->subMonth()]);
        Sanctum::actingAs(User::factory()->medico()->create());

        $this->getJson('/api/pacientes/anterior?tipo=DNI&numero=50123456')
            ->assertOk()
            ->assertJsonPath('alergias', 'Penicilina')
            ->assertJsonMissingPath('alertas');

        $this->getJson('/api/pacientes/anterior?tipo=DNI&numero=99999999')->assertNotFound();
    }

    public function test_la_ficha_muestra_las_internaciones_anteriores(): void
    {
        $vieja = $this->internacion(['numero_documento' => '50123456', 'diagnostico' => 'Bronquiolitis', 'fecha_ingreso' => now()->subMonths(3), 'fecha_alta' => now()->subMonths(3)->addDays(5)]);
        $actual = $this->internacion(['numero_documento' => '50123456', 'cama_id' => $this->cama(1)]);
        $this->internacion(['numero_documento' => '11111111', 'fecha_alta' => now()]);
        Sanctum::actingAs(User::factory()->enfermero()->create());

        $this->getJson("/api/pacientes/{$actual->id}")
            ->assertOk()
            ->assertJsonCount(1, 'internaciones_anteriores')
            ->assertJsonPath('internaciones_anteriores.0.id', $vieja->id)
            ->assertJsonPath('internaciones_anteriores.0.diagnostico', 'Bronquiolitis');
    }

    public function test_sin_documento_relaciona_por_nombre_y_fecha_de_nacimiento(): void
    {
        $vieja = $this->internacion(['fecha_alta' => now()->subMonth()]);
        $actual = $this->internacion(['cama_id' => $this->cama(1)]);
        Sanctum::actingAs(User::factory()->medico()->create());

        $this->getJson("/api/pacientes/{$actual->id}")->assertJsonPath('internaciones_anteriores.0.id', $vieja->id);
    }

    public function test_buscar_pacientes_por_apellido_o_documento(): void
    {
        $this->internacion(['apellido' => 'Gómez', 'numero_documento' => '50123456', 'fecha_alta' => now()]);
        $this->internacion(['apellido' => 'Sosa', 'cama_id' => $this->cama(1)]);
        Sanctum::actingAs(User::factory()->enfermero()->create());

        $this->getJson('/api/pacientes?buscar=Góm')->assertOk()->assertJsonCount(1)->assertJsonPath('0.apellido', 'Gómez');
        $this->getJson('/api/pacientes?buscar=5012')->assertJsonCount(1);
        $this->getJson('/api/pacientes?buscar=a')->assertJsonCount(0);
    }

    public function test_un_dado_de_alta_lo_ve_un_medico_de_otra_sala_pero_no_el_admin(): void
    {
        $paciente = $this->internacion(['cama_id' => $this->cama(1), 'fecha_alta' => now()]);
        $otra = Sala::create(['nombre' => 'Clínica']);

        Sanctum::actingAs(User::factory()->medico()->create(['sala_id' => $otra->id]));
        $this->getJson("/api/pacientes/{$paciente->id}")->assertOk();

        Sanctum::actingAs(User::factory()->administrador()->create());
        $this->getJson("/api/pacientes/{$paciente->id}")->assertForbidden();
        $this->getJson('/api/pacientes?buscar=Gómez')->assertForbidden();
    }

    private function cama(int $numero): int
    {
        return $this->sala->camas()->where('numero', $numero)->value('id');
    }

    private function internacion(array $cambios = []): Paciente
    {
        $datos = array_merge($this->datos(), ['fecha_ingreso' => now(), 'cama_id' => null], $cambios);
        $datos['tipo_documento'] = isset($datos['numero_documento']) ? 'DNI' : null;

        return Paciente::create($datos);
    }

    private function datos(array $cambios = []): array
    {
        return array_merge([
            'nombre' => 'Tomás',
            'apellido' => 'Gómez',
            'fecha_nacimiento' => '2022-03-10',
            'diagnostico' => 'Neumonía',
            'aislamiento' => 'contacto',
        ], $cambios);
    }
}
