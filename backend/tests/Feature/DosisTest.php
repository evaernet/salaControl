<?php

namespace Tests\Feature;

use App\Models\Medicacion;
use App\Models\Paciente;
use App\Models\Sala;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DosisTest extends TestCase
{
    use RefreshDatabase;

    private Paciente $paciente;

    private Medicacion $medicacion;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-12-01 10:30:00');

        $cama = Sala::create(['nombre' => 'Aislamiento'])->camas()->create(['numero' => 1]);
        $this->paciente = Paciente::create([
            'cama_id' => $cama->id, 'nombre' => 'Tomás', 'apellido' => 'Gómez', 'fecha_nacimiento' => '2022-03-10',
            'diagnostico' => 'Neumonía', 'aislamiento' => 'contacto', 'fecha_ingreso' => now()->subDay(),
        ]);
        // Cada 8 horas desde las 08:00 de ayer: 08:00, 16:00, 00:00, 08:00, 16:00...
        $this->medicacion = $this->paciente->medicaciones()->create([
            'nombre' => 'Amoxicilina', 'dosis' => '250 mg', 'via' => 'Oral', 'cada_horas' => 8, 'dias' => 7,
            'inicio' => '2026-11-30 08:00:00',
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_la_ficha_trae_la_agenda_de_dosis(): void
    {
        Sanctum::actingAs(User::factory()->enfermero()->create());

        $this->getJson("/api/pacientes/{$this->paciente->id}")
            ->assertOk()
            ->assertJsonPath('medicaciones.0.agenda.0.programada', '2026-11-30 16:00')
            ->assertJsonPath('medicaciones.0.agenda.0.estado', 'pendiente')
            ->assertJsonPath('medicaciones.0.agenda.1.programada', '2026-12-01 00:00')
            ->assertJsonPath('medicaciones.0.agenda.2.programada', '2026-12-01 08:00')
            ->assertJsonPath('medicaciones.0.agenda.3.programada', '2026-12-01 16:00');
    }

    public function test_enfermero_registra_una_dosis_administrada(): void
    {
        Sanctum::actingAs(User::factory()->enfermero()->create(['nombre' => 'Ana', 'apellido' => 'Ríos']));

        $this->postJson("/api/medicaciones/{$this->medicacion->id}/dosis", ['programada' => '2026-12-01 08:00', 'estado' => 'administrada'])
            ->assertCreated()
            ->assertJsonPath('estado', 'administrada')
            ->assertJsonPath('hora_real', '2026-12-01 10:30');

        $this->getJson("/api/pacientes/{$this->paciente->id}")
            ->assertJsonPath('medicaciones.0.agenda.2.estado', 'administrada')
            ->assertJsonPath('medicaciones.0.agenda.2.registrada_por', 'Ana Ríos');
    }

    public function test_corregir_una_dosis_ya_registrada(): void
    {
        Sanctum::actingAs(User::factory()->enfermero()->create());
        $url = "/api/medicaciones/{$this->medicacion->id}/dosis";

        $this->postJson($url, ['programada' => '2026-12-01 08:00', 'estado' => 'administrada']);
        $this->postJson($url, ['programada' => '2026-12-01 08:00', 'estado' => 'rechazada', 'observacion' => 'Vomitó']);

        $this->assertSame(1, $this->medicacion->registros()->count());
        $this->assertSame('rechazada', $this->medicacion->registros()->first()->estado);
    }

    public function test_no_se_registra_un_horario_que_no_corresponde_ni_uno_lejano(): void
    {
        Sanctum::actingAs(User::factory()->enfermero()->create());
        $url = "/api/medicaciones/{$this->medicacion->id}/dosis";

        $this->postJson($url, ['programada' => '2026-12-01 09:00', 'estado' => 'administrada'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Ese horario no corresponde a una dosis de esta indicación.');

        $this->postJson($url, ['programada' => '2026-12-01 16:00', 'estado' => 'administrada'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Todavía falta más de una hora para esa dosis.');
    }

    public function test_alerta_de_dosis_sin_registrar(): void
    {
        // Las de las 16:00 y las 00:00 quedan sin registrar; la de las 08:00 sí se registró.
        $this->medicacion->registros()->create(['programada' => '2026-12-01 08:00', 'estado' => 'administrada', 'hora_real' => '2026-12-01 08:05']);

        $this->assertContains('Dosis sin registrar: Amoxicilina 00:00', $this->paciente->fresh()->alertas);
    }

    public function test_el_admin_no_registra_dosis(): void
    {
        Sanctum::actingAs(User::factory()->administrador()->create());

        $this->postJson("/api/medicaciones/{$this->medicacion->id}/dosis", ['programada' => '2026-12-01 08:00', 'estado' => 'administrada'])
            ->assertForbidden();
    }
}
