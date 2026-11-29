<?php
namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Services\DataService;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use App\Validators\AdministradorValidator;

class Administrador {
    private const ROL_ADMIN = 1;

    public function __construct(private ContainerInterface $container) {}

    public function filter(Request $request, Response $response, array $args): Response {
        if (!$this->esAdmin($request)) {
            return $this->forbidden($response);
        }
        try {
            $dataService = $this->container->get(DataService::class);
            $path = 'administradores/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);

            $upstream = $dataService->get($path, $request->getQueryParams());
            $response->getBody()->write((string) $upstream->getBody());
            return $response
                ->withHeader(
                    'Content-Type', $upstream->getHeaderLine('Content-Type') ?: 'application/json; charset=utf-8')
                ->withStatus($upstream->getStatusCode());
        } catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    public function read(Request $request, Response $response, array $args): Response {
        if (!$this->esAdmin($request)) {
            return $this->forbidden($response);
        }
        try {
            $dataService = $this->container->get(DataService::class);
            $upstream = $dataService->get('administradores/' . rawurlencode($args['id']));

            return $this->proxy($response, $upstream);
        } catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    public function create(Request $request, Response $response, array $args): Response {
        if (!$this->esAdmin($request)) {
            return $this->forbidden($response);
        }
        try {
            $request->getBody()->rewind();
            $body = (string) $request->getBody();

            $data = json_decode($body, true);

            if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
                return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido']], 422);
            }
            $errors = (new AdministradorValidator())->validate($data);
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 422);
            }
            $dataService = $this->container->get(DataService::class);

            $upstream = $dataService->post('administradores', json_encode($data, JSON_THROW_ON_ERROR));
            return $this->proxy($response, $upstream);

        } catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    public function update(Request $request, Response $response, array $args): Response {
        if (!$this->esAdmin($request)) {
            return $this->forbidden($response);
        }
        try {
            $request->getBody()->rewind();
            $body = (string) $request->getBody();

            $data = json_decode($body, true);

            if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
                return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido']], 422);
            }
            $errors = (new AdministradorValidator())->validateUpdate($data);
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 422);
            }
            $dataService = $this->container->get(DataService::class);

            $upstream = $dataService->put('administradores/' . rawurlencode($args['id']), json_encode($data, JSON_THROW_ON_ERROR));
            return $this->proxy($response, $upstream);

        } catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    public function delete(Request $request, Response $response, array $args): Response {
        if (!$this->esAdmin($request)) {
            return $this->forbidden($response);
        }
        try {
            $dataService = $this->container->get(DataService::class);
            $path = 'administradores/' . rawurlencode($args['id']);

            $upstream = $dataService->get($path);
            if ($upstream->getStatusCode() !== 200) {
                return $this->json($response, json_decode((string) $upstream->getBody(), true),
                    $upstream->getStatusCode());
            }

            $administrador = json_decode((string) $upstream->getBody(), true)['data'] ?? [];
            if ((int) ($administrador['usuario_id'] ?? 0) === $this->usuarioSesion($request)) {
                return $this->json($response, ['error' => 'No puede eliminar su propio usuario.'], 403);
            }

            $upstream = $dataService->delete($path);

            return $this->json($response, json_decode((string) $upstream->getBody(), true),
                $upstream->getStatusCode() );

        } catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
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

    private function forbidden(Response $response): Response {
        return $this->json($response, ['error' => 'Solo el administrador puede gestionar administrativos.'], 403);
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
