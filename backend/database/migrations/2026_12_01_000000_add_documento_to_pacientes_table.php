<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Documento del paciente. Es opcional: hay recién nacidos sin DNI, extranjeros y chicos sin documento.
    // Sirve para encontrar sus internaciones anteriores.
    public function up(): void
    {
        Schema::table('pacientes', function (Blueprint $table) {
            $table->string('tipo_documento', 20)->nullable()->after('apellido');
            $table->string('numero_documento', 20)->nullable()->after('tipo_documento');

            $table->index('numero_documento');
        });
    }

    public function down(): void
    {
        Schema::table('pacientes', function (Blueprint $table) {
            $table->dropIndex(['numero_documento']);
            $table->dropColumn(['tipo_documento', 'numero_documento']);
        });
    }
};
