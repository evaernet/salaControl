<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pendiente extends Model
{
    protected $fillable = ['texto', 'hecho', 'user_id'];

    protected $casts = ['hecho' => 'boolean'];

    public function paciente()
    {
        return $this->belongsTo(Paciente::class);
    }
}
