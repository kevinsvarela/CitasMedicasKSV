<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\CitasValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class CitasValidatorTest extends TestCase
{
    private CitasValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new CitasValidator(
            new \DateTimeImmutable('2026-10-01 08:00:00', new \DateTimeZone('America/Costa_Rica'))
        );
    }

    public function testAcceptsAValidAppointment(): void
    {
        self::assertSame([], $this->validator->validateCreate($this->validAppointment()));
    }

    public function testAcceptsAnAppointmentWithoutOptionalReason(): void
    {
        $appointment = $this->validAppointment();
        unset($appointment['motivo']);

        self::assertSame([], $this->validator->validateCreate($appointment));
    }

    #[DataProvider('invalidCreateFieldProvider')]
    public function testRejectsInvalidAppointmentFields(string $field, mixed $value): void
    {
        $appointment = $this->validAppointment();
        $appointment[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validateCreate($appointment));
    }

    public static function invalidCreateFieldProvider(): array
    {
        return [
            'non-positive patient ID' => ['paciente_id', 0],
            'non-numeric doctor ID' => ['medico_id', 'abc'],
            'impossible date' => ['fecha_hora', '2026-02-30 10:00:00'],
            'non-text reason' => ['motivo', 123],
            'reason longer than 500 characters' => ['motivo', str_repeat('a', 501)],
            'unsupported field' => ['id', 1],
        ];
    }

    public function testAcceptsAReasonOf500Characters(): void
    {
        $appointment = $this->validAppointment();
        $appointment['motivo'] = str_repeat('a', 500);

        self::assertSame([], $this->validator->validateCreate($appointment));
    }

    public function testRejectsAnUpdateWithAReasonLongerThan500Characters(): void
    {
        self::assertArrayHasKey('motivo', $this->validator->validateUpdate(['motivo' => str_repeat('a', 501)]));
    }

    public function testAcceptsAValidPartialUpdate(): void
    {
        self::assertSame([], $this->validator->validateUpdate(['motivo' => 'Consulta']));
    }

    public function testRejectsAnUpdateWithoutAllowedFields(): void
    {
        self::assertArrayHasKey('body', $this->validator->validateUpdate([]));
    }

    public function testRejectsAnUpdateWithOnlyUnsupportedFields(): void
    {
        $errors = $this->validator->validateUpdate(['id' => 5]);

        self::assertArrayHasKey('id', $errors);
        self::assertArrayHasKey('body', $errors);
    }

    public function testAcceptsAValidPositiveId(): void
    {
        self::assertSame([], $this->validator->validateId('42', 'paciente_id'));
    }

    #[DataProvider('invalidIdProvider')]
    public function testRejectsInvalidIds(mixed $id): void
    {
        self::assertArrayHasKey('id', $this->validator->validateId($id));
    }

    public static function invalidIdProvider(): array
    {
        return [
            'zero' => [0],
            'negative' => [-1],
            'non-numeric' => ['abc'],
            'fractional' => [1.5],
            'missing' => [null],
        ];
    }

    public function testRequiresThePatient(): void
    {
        $appointment = $this->validAppointment();
        unset($appointment['paciente_id']);

        self::assertArrayHasKey('paciente_id', $this->validator->validateCreate($appointment));
    }

    #[DataProvider('validStatusProvider')]
    public function testAcceptsValidStatuses(string $status): void
    {
        self::assertSame([], $this->validator->validateEstado(['estado' => $status]));
    }

    public static function validStatusProvider(): array
    {
        return [
            'completed' => ['Completada'],
            'cancelled' => ['Cancelada'],
        ];
    }

    #[DataProvider('invalidStatusProvider')]
    public function testRejectsInvalidStatuses(mixed $status): void
    {
        self::assertArrayHasKey('estado', $this->validator->validateEstado(['estado' => $status]));
    }

    public static function invalidStatusProvider(): array
    {
        return [
            'back to scheduled' => ['Programada'],
            'unknown status' => ['Pendiente'],
            'lowercase status' => ['programada'],
            'empty status' => [''],
            'missing status' => [null],
        ];
    }

    public function testRejectsUnsupportedFieldsWhenChangingStatus(): void
    {
        $errors = $this->validator->validateEstado(['estado' => 'Completada', 'medico_id' => 2]);

        self::assertArrayHasKey('medico_id', $errors);
        self::assertArrayNotHasKey('estado', $errors);
    }

    public function testRejectsCreatingAnAppointmentInThePast(): void
    {
        $appointment = $this->validAppointment();
        $appointment['fecha_hora'] = '2026-09-30 10:00:00';

        self::assertSame(
            'La fecha y hora de la cita no pueden estar en el pasado.',
            $this->validator->validateCreate($appointment)['fecha_hora'] ?? null
        );
    }

    public function testRejectsCreatingAnAppointmentAtTheCurrentTime(): void
    {
        $appointment = $this->validAppointment();
        $appointment['fecha_hora'] = '2026-10-01 08:00:00';

        self::assertArrayHasKey('fecha_hora', $this->validator->validateCreate($appointment));
    }

    public function testRejectsReschedulingToThePast(): void
    {
        $errors = $this->validator->validateUpdate(['fecha_hora' => '2026-09-30 10:00:00'], '2026-10-20 10:00:00');

        self::assertArrayHasKey('fecha_hora', $errors);
    }

    public function testAcceptsKeepingTheCurrentDateTimeWhenUpdatingOtherFields(): void
    {
        $errors = $this->validator->validateUpdate(
            ['fecha_hora' => '2026-09-30 10:00:00', 'motivo' => 'Control'],
            '2026-09-30 10:00:00'
        );

        self::assertSame([], $errors);
    }

    public function testAcceptsReschedulingToTheFuture(): void
    {
        self::assertSame([], $this->validator->validateUpdate(['fecha_hora' => '2026-10-20 10:00:00'], '2026-10-15 10:00:00'));
    }

    #[DataProvider('closedAppointmentProvider')]
    public function testRejectsChangingTheStatusOfAClosedAppointment(string $status): void
    {
        $appointment = ['estado' => $status, 'fecha_hora' => '2026-09-30 10:00:00'];

        self::assertArrayHasKey('estado', $this->validator->validateCambioEstado($appointment, 'Completada'));
        self::assertArrayHasKey('estado', $this->validator->validateCambioEstado($appointment, 'Cancelada'));
    }

    public static function closedAppointmentProvider(): array
    {
        return [
            'completed' => ['Completada'],
            'cancelled' => ['Cancelada'],
        ];
    }

    public function testRejectsCompletingAnAppointmentBeforeItsDateTime(): void
    {
        $appointment = ['estado' => 'Programada', 'fecha_hora' => '2026-10-15 10:00:00'];

        self::assertSame(
            'La cita no se puede marcar como atendida antes de su fecha y hora.',
            $this->validator->validateCambioEstado($appointment, 'Completada')['estado'] ?? null
        );
    }

    public function testAcceptsCompletingAnAppointmentAfterItsDateTime(): void
    {
        $appointment = ['estado' => 'Programada', 'fecha_hora' => '2026-09-30 10:00:00'];

        self::assertSame([], $this->validator->validateCambioEstado($appointment, 'Completada'));
    }

    public function testAcceptsCancellingAFutureScheduledAppointment(): void
    {
        $appointment = ['estado' => 'Programada', 'fecha_hora' => '2026-10-15 10:00:00'];

        self::assertSame([], $this->validator->validateCambioEstado($appointment, 'Cancelada'));
    }

    public function testAcceptsCancellingWithTheMinimumHoursInAdvance(): void
    {
        $appointment = ['estado' => 'Programada', 'fecha_hora' => '2026-10-02 08:00:00'];

        self::assertSame([], $this->validator->validateCancelacion($appointment, 24));
    }

    public function testRejectsCancellingWithLessThanTheMinimumHours(): void
    {
        $appointment = ['estado' => 'Programada', 'fecha_hora' => '2026-10-02 07:59:00'];

        self::assertSame(
            'Solo se puede cancelar la cita con al menos 24 horas de anticipación.',
            $this->validator->validateCancelacion($appointment, 24)['fecha_hora'] ?? null
        );
    }

    public function testUsesTheConfiguredMinimumHours(): void
    {
        $appointment = ['estado' => 'Programada', 'fecha_hora' => '2026-10-02 10:00:00'];

        self::assertSame([], $this->validator->validateCancelacion($appointment, 24));
        self::assertArrayHasKey('fecha_hora', $this->validator->validateCancelacion($appointment, 48));
    }

    #[DataProvider('closedAppointmentProvider')]
    public function testRejectsCancellingAnAppointmentThatIsNotScheduled(string $status): void
    {
        $appointment = ['estado' => $status, 'fecha_hora' => '2026-10-15 10:00:00'];

        self::assertArrayHasKey('estado', $this->validator->validateCancelacion($appointment, 24));
    }

    #[DataProvider('notCancelledAppointmentProvider')]
    public function testRejectsDeletingAnAppointmentThatIsNotCancelled(string $status): void
    {
        self::assertSame(
            'Solo se pueden eliminar citas canceladas.',
            $this->validator->validateEliminacion(['estado' => $status])['estado'] ?? null
        );
    }

    public static function notCancelledAppointmentProvider(): array
    {
        return [
            'scheduled' => ['Programada'],
            'completed' => ['Completada'],
        ];
    }

    public function testAcceptsDeletingACancelledAppointment(): void
    {
        self::assertSame([], $this->validator->validateEliminacion(['estado' => 'Cancelada']));
    }

    public function testAcceptsAFreeSchedule(): void
    {
        $citas = [['id' => 5, 'fecha_hora' => '2026-10-15 11:00:00', 'estado' => 'Programada']];

        self::assertSame([], $this->validator->validateAgenda($citas, $citas, '2026-10-15 10:00:00'));
    }

    public function testRejectsADoctorWithAnotherScheduledAppointmentAtTheSameTime(): void
    {
        $citas = [['id' => 5, 'fecha_hora' => '2026-10-15 10:00:00', 'estado' => 'Programada']];

        self::assertArrayHasKey('medico_id', $this->validator->validateAgenda($citas, [], '2026-10-15 10:00:00'));
    }

    public function testRejectsAPatientWithAnotherScheduledAppointmentAtTheSameTime(): void
    {
        $citas = [['id' => 5, 'fecha_hora' => '2026-10-15 10:00:00', 'estado' => 'Programada']];

        self::assertArrayHasKey('paciente_id', $this->validator->validateAgenda([], $citas, '2026-10-15 10:00:00'));
    }

    #[DataProvider('closedAppointmentProvider')]
    public function testIgnoresAppointmentsThatAreNotScheduled(string $status): void
    {
        $citas = [['id' => 5, 'fecha_hora' => '2026-10-15 10:00:00', 'estado' => $status]];

        self::assertSame([], $this->validator->validateAgenda($citas, $citas, '2026-10-15 10:00:00'));
    }

    public function testIgnoresTheSameAppointmentWhenUpdating(): void
    {
        $citas = [['id' => 5, 'fecha_hora' => '2026-10-15 10:00:00', 'estado' => 'Programada']];

        self::assertSame([], $this->validator->validateAgenda($citas, $citas, '2026-10-15 10:00:00', '5'));
    }

    private function validAppointment(): array
    {
        return [
            'paciente_id' => 1,
            'medico_id' => 2,
            'fecha_hora' => '2026-10-15 10:00:00',
            'motivo' => 'Consulta general',
        ];
    }
}
