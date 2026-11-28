<?php

namespace App\controllers;

use App\Models\AdministradorModel;
use App\Models\User;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Administrador {

    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');

        $administrador = AdministradorModel::query()
            ->select(['administradores.id', 'administradores.usuario_id', 'administradores.nombre_completo', 'usuarios.username'])
            ->join('usuarios', 'administradores.usuario_id', '=', 'usuarios.id')
            ->where('administradores.id', $args['id'] ?? null)
            ->first();

        if ($administrador === null) {
            return $this->json($response, ['error' => 'Administrativo no encontrado.'], 404);
        }

        return $this->json($response, ['data' => $administrador->toArray()], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');

        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);

        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response,
                ['error' => 'El offset debe ser mayor o igual a 0 y el límite deber estar entre 1 y 100'],
                422);
        }
        $params = $request->getQueryParams();
        $name = trim((string) ($params['nombre'] ?? $params['nombre_completo'] ?? ''));

        $query = AdministradorModel::query()
            ->select([
                'administradores.id',
                'administradores.usuario_id',
                'administradores.nombre_completo',
                'usuarios.username'
            ])
            ->join('usuarios', 'administradores.usuario_id', '=', 'usuarios.id');

        if ($name !== '') {
            $query->where('administradores.nombre_completo', 'like', "%{$name}%");
        }

        $total = (clone $query)->count('administradores.id');

        $administradores = $query
            ->orderBy('administradores.nombre_completo')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $administradores,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total
            ]
        ], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $administrador = AdministradorModel::find($args['id'] ?? null);

        if ($administrador === null) {
            return $this->json($response, ['error' => 'Administrativo no encontrado.'], 404);
        }

        if (AdministradorModel::query()->count() <= 1) {
            return $this->json($response, ['error' => 'No se puede eliminar el último administrativo del sistema.'], 409);
        }

        $eloquent->connection()->transaction(static function () use ($administrador): void {
            $usuarioId = $administrador->usuario_id;

            $administrador->delete();

            if ($usuarioId !== null) {
                $usuario = User::find($usuarioId);
                if ($usuario !== null) {
                    $usuario->delete();
                }
            }
        });

        return $this->json($response, ['message' => 'Administrativo y usuario eliminados exitosamente.'], 200);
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
