<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Lo que pasó con cada dosis. Las dosis sin registro son las pendientes:
    // los horarios salen de la indicación (inicio + cada_horas).
    public function up(): void
    {
        Schema::create('dosis', function (Blueprint $table) {
            $table->id();
            $table->foreignId('medicacion_id')->constrained('medicaciones')->cascadeOnDelete();
            $table->dateTime('programada');
            $table->enum('estado', ['administrada', 'rechazada', 'suspendida']);
            $table->dateTime('hora_real');
            $table->string('observacion', 200)->nullable();
            $table->foreignUuid('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['medicacion_id', 'programada']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dosis');
    }
};
