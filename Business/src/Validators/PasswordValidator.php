<?php
declare (strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class PasswordValidator {
    private function reglaNueva(): v {
        return v::stringType()->length(v::between(8, 64));
    }

    public function validateCambio(array $data): array {
        $errores = [];
        $actual = $data['actual'] ?? null;
        $nueva = $data['nueva'] ?? null;

        if (v::stringType()->notBlank()->validate($actual)->hasFailed()) {
            $errores['actual'] = 'La contraseña actual es obligatoria.';
        }
        if ($this->reglaNueva()->validate($nueva)->hasFailed()) {
            $errores['nueva'] = 'La nueva contraseña debe tener entre 8 y 64 caracteres.';
        } elseif ($nueva === $actual) {
            $errores['nueva'] = 'La nueva contraseña debe ser distinta de la actual.';
        }
        if (($data['confirmacion'] ?? null) !== $nueva) {
            $errores['confirmacion'] = 'La confirmación no coincide con la nueva contraseña.';
        }

        return $errores;
    }

    public function validateReset(array $data): array {
        if ($this->reglaNueva()->validate($data['nueva'] ?? null)->hasFailed()) {
            return ['nueva' => 'La nueva contraseña debe tener entre 8 y 64 caracteres.'];
        }

        return [];
    }
}
