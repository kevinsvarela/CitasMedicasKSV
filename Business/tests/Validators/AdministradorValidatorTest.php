<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\AdministradorValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class AdministradorValidatorTest extends TestCase
{
    private AdministradorValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new AdministradorValidator();
    }

    public function testAcceptsAValidAdministrator(): void
    {
        self::assertSame([], $this->validator->validate($this->validAdministrator()));
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $administrator = $this->validAdministrator();
        $administrator[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($administrator));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'missing full name' => ['nombre_completo', ''],
            'invalid full name' => ['nombre_completo', 'Ana'],
            'missing username' => ['username', ''],
            'invalid username characters' => ['username', 'admin_01'],
            'password shorter than 8 characters' => ['password', 'Cl12#'],
            'password without a symbol' => ['password', 'Clave123'],
        ];
    }

    #[DataProvider('requiredFieldProvider')]
    public function testRequiresEachFieldWhenCreating(string $field): void
    {
        $administrator = $this->validAdministrator();
        unset($administrator[$field]);

        self::assertArrayHasKey($field, $this->validator->validate($administrator));
    }

    public static function requiredFieldProvider(): array
    {
        return [
            'full name' => ['nombre_completo'],
            'username' => ['username'],
            'password' => ['password'],
        ];
    }

    public function testAcceptsAValidUpdate(): void
    {
        self::assertSame([], $this->validator->validateUpdate(['nombre_completo' => 'Laura Patricia Solano']));
    }

    public function testRejectsAnUpdateWithAnInvalidFullName(): void
    {
        self::assertArrayHasKey('nombre_completo', $this->validator->validateUpdate(['nombre_completo' => 'Ana']));
    }

    private function validAdministrator(): array
    {
        return [
            'nombre_completo' => 'Laura Patricia Solano',
            'username' => 'admin123',
            'password' => 'Clave123#',
        ];
    }
}
