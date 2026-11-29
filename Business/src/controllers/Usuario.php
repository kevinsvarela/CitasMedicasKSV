<?php
namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Services\DataService;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use App\Validators\PasswordValidator;

class Usuario {
    private const ROL_ADMIN = 1;

    public function __construct(private ContainerInterface $container) {}

    public function changePassword(Request $request, Response $response, array $args): Response {
        try {
            $data = $this->leerJson($request);
            if ($data === null) {
                return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido']], 422);
            }
            $errors = (new PasswordValidator())->validateCambio($data);
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 422);
            }
            $dataService = $this->container->get(DataService::class);
            $body = json_encode(['actual' => $data['actual'], 'nueva' => $data['nueva']], JSON_THROW_ON_ERROR);

            $upstream = $dataService->patch('usuarios/password/' . $this->usuarioSesion($request), $body);
            return $this->proxy($response, $upstream);

        } catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    public function resetPassword(Request $request, Response $response, array $args): Response {
        if (!$this->esAdmin($request)) {
            return $this->json($response, ['error' => 'Solo el administrador puede resetear contraseñas.'], 403);
        }
        $id = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }
        if ($id === $this->usuarioSesion($request)) {
            return $this->json($response, ['error' => 'Para su propio usuario use la opción Cambiar contraseña.'], 403);
        }
        try {
            $data = $this->leerJson($request);
            if ($data === null) {
                return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido']], 422);
            }
            $errors = (new PasswordValidator())->validateReset($data);
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 422);
            }
            $dataService = $this->container->get(DataService::class);
            $body = json_encode(['nueva' => $data['nueva']], JSON_THROW_ON_ERROR);

            $upstream = $dataService->patch('usuarios/reset-password/' . $id, $body);
            return $this->proxy($response, $upstream);

        } catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    private function leerJson(Request $request): ?array {
        $request->getBody()->rewind();
        $data = json_decode((string) $request->getBody(), true);

        return is_array($data) && json_last_error() === JSON_ERROR_NONE ? $data : null;
    }

    private function proxy(Response $response, Response $upstream): Response {
        $response->getBody()->write((string) $upstream->getBody());
        return $response
            ->withHeader('Content-Type', $upstream->getHeaderLine('Content-Type') ?: 'application/json; charset=utf-8')
            ->withStatus($upstream->getStatusCode());
    }

    private function esAdmin(Request $request): bool {
        $token = $request->getAttribute('token');
        return is_array($token) && (int) ($token['rol_id'] ?? 0) === self::ROL_ADMIN;
    }

    private function usuarioSesion(Request $request): int {
        $token = $request->getAttribute('token');
        return is_array($token) ? (int) ($token['sub'] ?? 0) : 0;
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
