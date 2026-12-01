<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CamaController;
use App\Http\Controllers\Api\ControlController;
use App\Http\Controllers\Api\EvolucionController;
use App\Http\Controllers\Api\MedicacionController;
use App\Http\Controllers\Api\PacienteController;
use App\Http\Controllers\Api\PaseController;
use App\Http\Controllers\Api\SalaController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

// Hasta 10 intentos de login por minuto.
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Cualquier usuario puede ver las salas y sus camas.
    Route::get('/salas', [SalaController::class, 'index']);
    Route::get('/salas/{sala}', [SalaController::class, 'show']);

    // Cualquier rol puede cambiar el estado de una cama de su sala.
    Route::put('/camas/{cama}', [CamaController::class, 'update']);

    // Lo clínico (ver pacientes, buscarlos y registrar controles) es para médico y enfermero.
    Route::middleware('role:medico,enfermero')->group(function () {
        Route::get('/pacientes', [PacienteController::class, 'index']);
        Route::get('/pacientes/anterior', [PacienteController::class, 'anterior']);
        Route::get('/pacientes/{paciente}', [PacienteController::class, 'show']);
        Route::post('/pacientes/{paciente}/controles', [ControlController::class, 'store']);
        Route::post('/medicaciones/{medicacion}/dosis', [MedicacionController::class, 'registrarDosis']);

        // Pase de guardia: lo ven los dos; los pendientes los anota el médico y los tilda quien recibe.
        Route::get('/salas/{sala}/pase', [PaseController::class, 'show']);
        Route::put('/pendientes/{pendiente}', [PaseController::class, 'marcarPendiente']);
    });

    // Internar, editar, cambiar de cama, dar el alta, indicar medicación, evolucionar y preparar el pase: solo el médico.
    Route::middleware('role:medico')->group(function () {
        Route::post('/pacientes', [PacienteController::class, 'store']);
        Route::put('/pacientes/{paciente}', [PacienteController::class, 'update']);
        Route::post('/pacientes/{paciente}/cambiar-cama', [PacienteController::class, 'cambiarCama']);
        Route::post('/pacientes/{paciente}/alta', [PacienteController::class, 'alta']);

        Route::post('/pacientes/{paciente}/medicaciones', [MedicacionController::class, 'store']);
        Route::post('/medicaciones/{medicacion}/suspender', [MedicacionController::class, 'suspender']);

        Route::post('/pacientes/{paciente}/evoluciones', [EvolucionController::class, 'store']);

        Route::put('/pacientes/{paciente}/pase', [PaseController::class, 'actualizar']);
        Route::post('/pacientes/{paciente}/pendientes', [PaseController::class, 'agregarPendiente']);
        Route::delete('/pendientes/{pendiente}', [PaseController::class, 'borrarPendiente']);
    });

    // Lo que sigue es solo para el administrador. Médico y enfermero reciben 403.
    Route::middleware('role:administrador')->group(function () {
        Route::apiResource('users', UserController::class)->except('destroy');

        Route::post('/salas', [SalaController::class, 'store']);
        Route::delete('/salas/{sala}', [SalaController::class, 'destroy']);

        Route::post('/salas/{sala}/camas', [CamaController::class, 'store']);
        Route::delete('/camas/{cama}', [CamaController::class, 'destroy']);
    });
});
