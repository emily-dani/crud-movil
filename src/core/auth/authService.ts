import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "jwt_access_token";
const ADMIN_KEY = "user_es_admin";
const BIO_USER_KEY = "biometria_username";
const BIO_PASS_KEY = "biometria_password";
const API_URL = process.env.EXPO_PUBLIC_API_URL;

export async function iniciarSesion(username: string, password: string): Promise<void> {
  const response = await fetch(`${API_URL}/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    throw new Error("Usuario o contraseña incorrectos");
  }

  const data = await response.json();
  await SecureStore.setItemAsync(TOKEN_KEY, data.access);

  // Guardar credenciales cifradas para futuros ingresos con huella
  await SecureStore.setItemAsync(BIO_USER_KEY, username);
  await SecureStore.setItemAsync(BIO_PASS_KEY, password);

  // Consultar si es superusuario
  const perfilRes = await fetch(`${API_URL}/perfil/`, {
    headers: { Authorization: `Bearer ${data.access}` },
  });
  if (perfilRes.ok) {
    const perfil = await perfilRes.json();
    await SecureStore.setItemAsync(ADMIN_KEY, perfil.es_admin ? "true" : "false");
  }
}

export async function registrarUsuario(username: string, email: string, password: string): Promise<void> {
  const response = await fetch(`${API_URL}/registro/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const mensaje = errorData.username?.[0] || errorData.password?.[0] || "No se pudo crear la cuenta";
    throw new Error(mensaje);
  }

  // Vincular la nueva cuenta a la huella para el siguiente ingreso
  await SecureStore.setItemAsync(BIO_USER_KEY, username);
  await SecureStore.setItemAsync(BIO_PASS_KEY, password);
}

/** Verifica si el teléfono tiene sensor biométrico y huellas registradas + una cuenta guardada */
export async function puedeUsarHuella(): Promise<{ disponible: boolean; usuario: string | null }> {
  const tieneHardware = await LocalAuthentication.hasHardwareAsync();
  const estaEnrolado = await LocalAuthentication.isEnrolledAsync();
  const usuario = await SecureStore.getItemAsync(BIO_USER_KEY);
  const password = await SecureStore.getItemAsync(BIO_PASS_KEY);

  return {
    disponible: tieneHardware && estaEnrolado && Boolean(usuario && password),
    usuario,
  };
}

/** Solicita la huella digital y, si es válida, inicia sesión automáticamente */
export async function iniciarSesionConHuella(): Promise<void> {
  const usuario = await SecureStore.getItemAsync(BIO_USER_KEY);
  const password = await SecureStore.getItemAsync(BIO_PASS_KEY);

  if (!usuario || !password) {
    throw new Error("Primero debes iniciar sesión con tu usuario y contraseña.");
  }

  const resultado = await LocalAuthentication.authenticateAsync({
    promptMessage: `Ingresar como ${usuario}`,
    cancelLabel: "Usar contraseña",
    disableDeviceFallback: false,
  });

  if (!resultado.success) {
    throw new Error("Autenticación con huella cancelada o no reconocida.");
  }

  await iniciarSesion(usuario, password);
}

export async function obtenerToken(): Promise<string | null> {
  return await SecureStore.getItemAsync(TOKEN_KEY);
}

export async function esSuperUsuario(): Promise<boolean> {
  const valor = await SecureStore.getItemAsync(ADMIN_KEY);
  return valor === "true";
}

export async function cerrarSesion(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(ADMIN_KEY);
}

export type PerfilUsuario = {
  username: string;
  nombreCompleto: string;
  email: string;
  ciudad: string;
  categoriaFavorita: string;
  esAdmin: boolean;
};

const PERFIL_PREFIX = "perfil_datos_";

export async function obtenerPerfilUsuario(): Promise<PerfilUsuario> {
  const usernameLocal = (await SecureStore.getItemAsync(BIO_USER_KEY)) || "Usuario";
  const esAdmin = (await SecureStore.getItemAsync(ADMIN_KEY)) === "true";
  const guardadoRaw = await SecureStore.getItemAsync(`${PERFIL_PREFIX}${usernameLocal}`);
  const localData = guardadoRaw ? JSON.parse(guardadoRaw) : {};

  let username = usernameLocal;
  let nombreCompleto = localData.nombreCompleto || usernameLocal;
  let email = localData.email || `${usernameLocal.toLowerCase()}@correo.com`;

  try {
    const token = await obtenerToken();
    if (token && API_URL) {
      const res = await fetch(`${API_URL}/perfil/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        username = data.username || username;
        nombreCompleto = data.first_name || data.username || nombreCompleto;
        email = data.email || email;
      }
    }
  } catch {
    // Mantener datos locales si no hay red
  }

  return {
    username,
    nombreCompleto,
    email,
    ciudad: localData.ciudad || "Quito, Ecuador",
    categoriaFavorita: localData.categoriaFavorita || "Ciencia Ficción y Novela",
    esAdmin,
  };
}

export async function guardarPerfilUsuario(
  datos: Omit<PerfilUsuario, "username" | "esAdmin">
): Promise<void> {
  const token = await obtenerToken();
  const usernameAnterior = (await SecureStore.getItemAsync(BIO_USER_KEY)) || "Usuario";

  // 1. Actualizar en la base de datos de Django
  if (token && API_URL) {
    const res = await fetch(`${API_URL}/perfil/`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        nombre_completo: datos.nombreCompleto.trim(),
        email: datos.email.trim(),
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.username?.[0] || "No se pudo actualizar en el servidor");
    }

    const actualizado = await res.json();
    const nuevoUsername = actualizado.username || datos.nombreCompleto.trim();

    // Actualizar llave biométrica si cambió el username
    if (nuevoUsername !== usernameAnterior) {
      await SecureStore.deleteItemAsync(`${PERFIL_PREFIX}${usernameAnterior}`);
      await SecureStore.setItemAsync(BIO_USER_KEY, nuevoUsername);
    }
  }

  // 2. Guardar datos complementarios en el teléfono
  const usernameActual = (await SecureStore.getItemAsync(BIO_USER_KEY)) || datos.nombreCompleto.trim();
  await SecureStore.setItemAsync(
    `${PERFIL_PREFIX}${usernameActual}`,
    JSON.stringify({
      nombreCompleto: datos.nombreCompleto.trim(),
      email: datos.email.trim(),
      ciudad: datos.ciudad.trim(),
      categoriaFavorita: datos.categoriaFavorita.trim(),
    })
  );
}

export async function eliminarCuentaLocal(): Promise<void> {
  const token = await obtenerToken();
  const username = await SecureStore.getItemAsync(BIO_USER_KEY);

  // Eliminar usuario en la base de datos de Django
  if (token && API_URL) {
    await fetch(`${API_URL}/perfil/`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }

  if (username) {
    await SecureStore.deleteItemAsync(`${PERFIL_PREFIX}${username}`);
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(ADMIN_KEY);
  await SecureStore.deleteItemAsync(BIO_USER_KEY);
  await SecureStore.deleteItemAsync(BIO_PASS_KEY);
}