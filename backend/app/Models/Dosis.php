<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Dosis extends Model
{
    const ESTADOS = ['administrada', 'rechazada', 'suspendida'];

    protected $table = 'dosis';

    protected $fillable = ['programada', 'estado', 'hora_real', 'observacion', 'user_id'];

    protected $casts = [
        'programada' => 'datetime:Y-m-d H:i',
        'hora_real' => 'datetime:Y-m-d H:i',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
