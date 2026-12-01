<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Evolucion extends Model
{
    protected $table = 'evoluciones';

    protected $fillable = ['texto', 'fecha', 'user_id'];

    protected $casts = ['fecha' => 'datetime:Y-m-d H:i'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
