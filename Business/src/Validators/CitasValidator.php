<?php

declare(strict_types=1);

namespace App\Validators;

final class CitasValidator
{
    private const ESTADOS_DESTINO = ['Completada', 'Cancelada'];
    private const ZONA_HORARIA = 'America/Costa_Rica';

    private \DateTimeImmutable $now;

    public function __construct(?\DateTimeImmutable $now = null)
    {
        $this->now = $now ?? new \DateTimeImmutable('now', new \DateTimeZone(self::ZONA_HORARIA));
    }

    public function validateId(mixed $id, string $field = 'id'): array
    {
        $validatedId = filter_var($id, FILTER_VALIDATE_INT);
        if ($validatedId === false || $validatedId < 1) {
            return [$field => 'Debe ser un entero positivo.'];
        }

        return [];
    }

    public function validateCreate(array $data): array
    {
        $errors = [];
        $allowedFields = ['paciente_id', 'medico_id', 'fecha_hora', 'motivo'];

        foreach (array_diff(array_keys($data), $allowedFields) as $field) {
            $errors[$field] = 'Este campo no se puede enviar al crear una cita.';
        }

        foreach (['paciente_id', 'medico_id'] as $field) {
            $validatedId = filter_var($data[$field] ?? null, FILTER_VALIDATE_INT);
            if ($validatedId === false || $validatedId < 1) {
                $errors[$field] = 'Debe ser un entero positivo.';
            }
        }

        if (!$this->isValidDateTime($data['fecha_hora'] ?? null)) {
            $errors['fecha_hora'] = 'Debe tener el formato Y-m-d H:i:s.';
        } elseif (!$this->isFuture($data['fecha_hora'])) {
            $errors['fecha_hora'] = 'La fecha y hora de la cita no pueden estar en el pasado.';
        }

        if (array_key_exists('motivo', $data) && $data['motivo'] !== null && !is_string($data['motivo'])) {
            $errors['motivo'] = 'El motivo debe ser texto o null.';
        } elseif (is_string($data['motivo'] ?? null) && mb_strlen(trim($data['motivo'])) > 500) {
            $errors['motivo'] = 'El motivo debe tener máximo 500 caracteres.';
        }

        return $errors;
    }

    public function validateUpdate(array $data, ?string $currentDateTime = null): array
    {
        $allowedFields = ['paciente_id', 'medico_id', 'fecha_hora', 'motivo'];
        $errors = [];

        foreach (array_diff(array_keys($data), $allowedFields) as $field) {
            $errors[$field] = 'Este campo no se puede actualizar en una cita.';
        }

        if (array_intersect(array_keys($data), $allowedFields) === []) {
            $errors['body'] = 'Debe indicar al menos un campo válido para actualizar.';
        }

        foreach (['paciente_id', 'medico_id'] as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }

            $validatedId = filter_var($data[$field], FILTER_VALIDATE_INT);
            if ($validatedId === false || $validatedId < 1) {
                $errors[$field] = 'Debe ser un entero positivo.';
            }
        }

        if (array_key_exists('fecha_hora', $data)) {
            if (!$this->isValidDateTime($data['fecha_hora'])) {
                $errors['fecha_hora'] = 'Debe tener el formato Y-m-d H:i:s.';
            } elseif (trim($data['fecha_hora']) !== $currentDateTime && !$this->isFuture($data['fecha_hora'])) {
                $errors['fecha_hora'] = 'La fecha y hora de la cita no pueden estar en el pasado.';
            }
        }

        if (array_key_exists('motivo', $data) && $data['motivo'] !== null && !is_string($data['motivo'])) {
            $errors['motivo'] = 'El motivo debe ser texto o null.';
        } elseif (is_string($data['motivo'] ?? null) && mb_strlen(trim($data['motivo'])) > 500) {
            $errors['motivo'] = 'El motivo debe tener máximo 500 caracteres.';
        }

        return $errors;
    }

    public function validateEstado(array $data): array
    {
        $errors = [];

        foreach (array_diff(array_keys($data), ['estado']) as $field) {
            $errors[$field] = 'Este campo no se puede enviar al cambiar el estado de una cita.';
        }

        if (!in_array($data['estado'] ?? null, self::ESTADOS_DESTINO, true)) {
            $errors['estado'] = 'Debe ser Completada o Cancelada.';
        }

        return $errors;
    }

    public function validateCambioEstado(array $cita, string $estado): array
    {
        if (($cita['estado'] ?? null) !== 'Programada') {
            return ['estado' => 'Solo las citas programadas pueden cambiar de estado.'];
        }

        if ($estado === 'Completada' && $this->isFuture((string) ($cita['fecha_hora'] ?? ''))) {
            return ['estado' => 'La cita no se puede marcar como atendida antes de su fecha y hora.'];
        }

        return [];
    }

    public function validateCancelacion(array $cita, int $horasMinimas): array
    {
        if (($cita['estado'] ?? null) !== 'Programada') {
            return ['estado' => 'Solo se pueden cancelar citas programadas.'];
        }

        $fechaHora = \DateTimeImmutable::createFromFormat(
            '!Y-m-d H:i:s',
            trim((string) ($cita['fecha_hora'] ?? '')),
            new \DateTimeZone(self::ZONA_HORARIA)
        );
        if ($fechaHora === false || $fechaHora < $this->now->modify("+{$horasMinimas} hours")) {
            return ['fecha_hora' => "Solo se puede cancelar la cita con al menos {$horasMinimas} horas de anticipación."];
        }

        return [];
    }

    public function validateAgenda(array $citasMedico, array $citasPaciente, string $fechaHora, mixed $citaId = null): array
    {
        if ($this->hasConflict($citasMedico, $fechaHora, $citaId)) {
            return ['medico_id' => 'El médico ya tiene una cita programada en ese horario.'];
        }

        if ($this->hasConflict($citasPaciente, $fechaHora, $citaId)) {
            return ['paciente_id' => 'El paciente ya tiene una cita programada en ese horario.'];
        }

        return [];
    }

    public function validateEliminacion(array $cita): array
    {
        if (($cita['estado'] ?? null) !== 'Cancelada') {
            return ['estado' => 'Solo se pueden eliminar citas canceladas.'];
        }

        return [];
    }

    private function hasConflict(array $citas, string $fechaHora, mixed $citaId): bool
    {
        foreach ($citas as $cita) {
            if (
                ($cita['estado'] ?? null) === 'Programada'
                && trim((string) ($cita['fecha_hora'] ?? '')) === trim($fechaHora)
                && (string) ($cita['id'] ?? '') !== (string) $citaId
            ) {
                return true;
            }
        }

        return false;
    }

    private function isFuture(string $value): bool
    {
        $dateTime = \DateTimeImmutable::createFromFormat(
            '!Y-m-d H:i:s',
            trim($value),
            new \DateTimeZone(self::ZONA_HORARIA)
        );

        return $dateTime !== false && $dateTime > $this->now;
    }

    private function isValidDateTime(mixed $value): bool
    {
        if (!is_string($value)) {
            return false;
        }

        $dateTime = trim($value);
        $parsedDateTime = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $dateTime);
        $dateErrors = \DateTimeImmutable::getLastErrors();

        return $parsedDateTime !== false
            && ($dateErrors === false || ($dateErrors['warning_count'] === 0 && $dateErrors['error_count'] === 0))
            && $parsedDateTime->format('Y-m-d H:i:s') === $dateTime;
    }
}
