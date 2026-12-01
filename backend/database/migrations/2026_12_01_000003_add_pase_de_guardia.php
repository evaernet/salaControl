<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Lo que el médico agrega para el pase de guardia: la gravedad, qué hacer si algo cambia
    // y una lista de pendientes. El resto del pase sale de los datos que ya se cargan.
    public function up(): void
    {
        Schema::table('pacientes', function (Blueprint $table) {
            $table->enum('gravedad', ['estable', 'vigilar', 'inestable'])->default('estable')->after('aislamiento');
            $table->string('contingencia', 300)->nullable()->after('gravedad');
        });

        Schema::create('pendientes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('paciente_id')->constrained('pacientes')->cascadeOnDelete();
            $table->foreignUuid('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('texto', 200);
            $table->boolean('hecho')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pendientes');

        Schema::table('pacientes', function (Blueprint $table) {
            $table->dropColumn(['gravedad', 'contingencia']);
        });
    }
};
