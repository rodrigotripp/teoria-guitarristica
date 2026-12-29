// Envuelve un objeto para que cualquier cambio, también dentro de objetos y listas anidados, avise a `onChange`.
// Así quien modifica el estado no tiene que acordarse de pedir que se redibuje: olvidarlo era una fuente de errores.
export function reactive<T extends object>(target: T, onChange: () => void): T {
  const proxies = new WeakMap<object, object>();
  const targets = new WeakMap<object, object>();

  // Lo que se guarda es siempre el objeto original: si se asignara un proxy, quedaría un proxy dentro de otro
  const raw = (value: unknown): unknown =>
    typeof value === 'object' && value !== null ? (targets.get(value) ?? value) : value;

  const wrap = (value: unknown): unknown => {
    if (typeof value !== 'object' || value === null) return value;
    const original = raw(value) as object;
    let proxy = proxies.get(original);
    if (!proxy) {
      proxy = new Proxy(original, handler);
      proxies.set(original, proxy);
      targets.set(proxy, original);
    }
    return proxy;
  };

  const handler: ProxyHandler<object> = {
    get: (object, key) => wrap(Reflect.get(object, key)),
    set(object, key, value) {
      const previous = Reflect.get(object, key);
      const next = raw(value);
      const done = Reflect.set(object, key, next);
      // Asignar lo mismo no cambia nada: sin esta comprobación, los controles que se vuelcan en cada sincronización
      // dejarían el estado siempre pendiente de redibujar
      if (!Object.is(previous, next)) onChange();
      return done;
    },
    deleteProperty(object, key) {
      const had = Reflect.has(object, key);
      const done = Reflect.deleteProperty(object, key);
      if (had) onChange();
      return done;
    },
  };

  return wrap(target) as T;
}
