<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\PasswordValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class PasswordValidatorTest extends TestCase
{
    private PasswordValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new PasswordValidator();
    }

    public function testAcceptsAValidChange(): void
    {
        self::assertSame([], $this->validator->validateCambio($this->validChange()));
    }

    #[DataProvider('invalidChangeProvider')]
    public function testRejectsInvalidChanges(string $field, mixed $value, string $expectedField): void
    {
        $change = $this->validChange();
        $change[$field] = $value;

        self::assertArrayHasKey($expectedField, $this->validator->validateCambio($change));
    }

    public static function invalidChangeProvider(): array
    {
        return [
            'missing current password' => ['actual', '', 'actual'],
            'new password shorter than 8 characters' => ['nueva', 'Clave1#', 'nueva'],
            'new password longer than 64 characters' => ['nueva', str_repeat('a', 65), 'nueva'],
            'new password equal to the current one' => ['nueva', 'Actual123#', 'nueva'],
            'confirmation does not match' => ['confirmacion', 'Otra1234#', 'confirmacion'],
        ];
    }

    public function testRejectsAChangeWithoutData(): void
    {
        $errors = $this->validator->validateCambio([]);

        self::assertArrayHasKey('actual', $errors);
        self::assertArrayHasKey('nueva', $errors);
    }

    public function testAcceptsAValidReset(): void
    {
        self::assertSame([], $this->validator->validateReset(['nueva' => 'Temporal1']));
    }

    #[DataProvider('invalidResetProvider')]
    public function testRejectsAnInvalidReset(mixed $value): void
    {
        self::assertArrayHasKey('nueva', $this->validator->validateReset(['nueva' => $value]));
    }

    public static function invalidResetProvider(): array
    {
        return [
            'missing' => [null],
            'shorter than 8 characters' => ['Temp1'],
            'not a string' => [12345678],
        ];
    }

    private function validChange(): array
    {
        return [
            'actual' => 'Actual123#',
            'nueva' => 'Nueva123#',
            'confirmacion' => 'Nueva123#',
        ];
    }
}
