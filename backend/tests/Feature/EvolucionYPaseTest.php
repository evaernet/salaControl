<?php

namespace Tests\Feature;

use App\Models\Paciente;
use App\Models\Sala;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EvolucionYPaseTest extends TestCase
{
    use RefreshDatabase;

    private Sala $sala;

    protected function setUp(): void
    {
        parent::setUp();

        $this->sala = Sala::create(['nombre' => 'Aislamiento']);
        foreach ([1, 2, 3] as $numero) {
            $this->sala->camas()->create(['numero' => $numero]);
        }
    }

    public function test_medico_escribe_la_evolucion_y_queda_en_la_ficha(): void
    {
        $paciente = $this->internar(1);
        Sanctum::actingAs(User::factory()->medico()->create(['nombre' => 'Laura']));

        $this->postJson("/api/pacientes/{$paciente->id}/evoluciones", ['texto' => 'Afebril, buena mecánica ventilatoria.'])
            ->assertCreated()
            ->assertJsonPath('user.nombre', 'Laura');

        $this->getJson("/api/pacientes/{$paciente->id}")
            ->assertJsonPath('evoluciones.0.texto', 'Afebril, buena mecánica ventilatoria.');

        $this->postJson("/api/pacientes/{$paciente->id}/evoluciones", ['texto' => ''])->assertUnprocessable();
    }

    public function test_el_enfermero_no_escribe_evoluciones(): void
    {
        $paciente = $this->internar(1);
        Sanctum::actingAs(User::factory()->enfermero()->create());

        $this->postJson("/api/pacientes/{$paciente->id}/evoluciones", ['texto' => 'Hola'])->assertForbidden();
    }

    public function test_pase_de_guardia_ordenado_por_gravedad_con_pendientes(): void
    {
        $estable = $this->internar(1);
        $grave = $this->internar(3);
        $this->internar(2)->update(['fecha_alta' => now()]);

        Sanctum::actingAs(User::factory()->medico()->create());

        $this->putJson("/api/pacientes/{$grave->id}/pase", ['gravedad' => 'inestable', 'contingencia' => 'Si satura menos de 92%, avisar.'])
            ->assertOk();
        $this->postJson("/api/pacientes/{$grave->id}/pendientes", ['texto' => 'Pedir hemocultivo'])->assertCreated();
        $grave->controles()->create(['temperatura' => 38.9, 'fecha' => now()]);

        $this->getJson("/api/salas/{$this->sala->id}/pase")
            ->assertOk()
            ->assertJsonCount(2, 'pacientes')
            ->assertJsonPath('pacientes.0.id', $grave->id)
            ->assertJsonPath('pacientes.0.gravedad', 'inestable')
            ->assertJsonPath('pacientes.0.contingencia', 'Si satura menos de 92%, avisar.')
            ->assertJsonPath('pacientes.0.pendientes.0.texto', 'Pedir hemocultivo')
            ->assertJsonPath('pacientes.0.alertas.0', 'Fiebre: 38,9 °C')
            ->assertJsonPath('pacientes.1.id', $estable->id);
    }

    public function test_el_enfermero_tilda_un_pendiente_pero_no_lo_crea(): void
    {
        $paciente = $this->internar(1);
        $pendiente = $paciente->pendientes()->create(['texto' => 'Control a las 22 h']);
        Sanctum::actingAs(User::factory()->enfermero()->create());

        $this->putJson("/api/pendientes/{$pendiente->id}", ['hecho' => true])->assertOk()->assertJsonPath('hecho', true);
        $this->postJson("/api/pacientes/{$paciente->id}/pendientes", ['texto' => 'Otro'])->assertForbidden();
    }

    public function test_pase_de_una_sala_ajena(): void
    {
        $otra = Sala::create(['nombre' => 'Clínica']);
        Sanctum::actingAs(User::factory()->medico()->create(['sala_id' => $otra->id]));

        $this->getJson("/api/salas/{$this->sala->id}/pase")->assertForbidden();
    }

    private function internar(int $numero): Paciente
    {
        return Paciente::create([
            'cama_id' => $this->sala->camas()->where('numero', $numero)->value('id'),
            'nombre' => "Paciente {$numero}", 'apellido' => 'Gómez', 'fecha_nacimiento' => '2022-03-10',
            'diagnostico' => 'Neumonía', 'aislamiento' => 'contacto', 'fecha_ingreso' => now(),
        ]);
    }
}
