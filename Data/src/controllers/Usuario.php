<?php

namespace App\controllers;

use App\Models\User;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Usuario {

    public function __construct(private ContainerInterface $container) {}

    public function changePassword(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $usuario = User::find($args['id'] ?? null);

        if ($usuario === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $actual = (string) ($data['actual'] ?? '');
        $nueva = (string) ($data['nueva'] ?? '');

        if (mb_strlen($nueva) < 8) {
            return $this->json($response, ['errors' => ['nueva' => 'Debe tener al menos 8 caracteres.']], 422);
        }
        if (!password_verify($actual, (string) $usuario->password)) {
            return $this->json($response, ['errors' => ['actual' => 'La contraseña actual es incorrecta.']], 422);
        }

        $usuario->password = password_hash($nueva, PASSWORD_DEFAULT);
        $usuario->save();

        return $this->json($response, ['message' => 'Contraseña actualizada exitosamente.'], 200);
    }

    public function resetPassword(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $usuario = User::find($args['id'] ?? null);

        if ($usuario === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $nueva = (string) ($data['nueva'] ?? '');

        if (mb_strlen($nueva) < 8) {
            return $this->json($response, ['errors' => ['nueva' => 'Debe tener al menos 8 caracteres.']], 422);
        }

        $usuario->password = password_hash($nueva, PASSWORD_DEFAULT);
        $usuario->save();

        return $this->json($response, ['message' => 'Contraseña reseteada exitosamente.'], 200);
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        ));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
