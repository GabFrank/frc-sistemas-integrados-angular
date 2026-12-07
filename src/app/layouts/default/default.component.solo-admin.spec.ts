import { BehaviorSubject, of, Subject } from "rxjs";
import { DefaultComponent } from "./default.component";
import { MainService } from "../../main.service";
import { DevolucionComponent } from "../../modules/operaciones/devolucion/devolucion.component";

/** Usuario de la sesión con los roles dados; null = sin sesión. */
function mainServiceCon(usuario: { nickname?: string; roles?: string[] } | null): any {
  return {
    usuarioActual: usuario,
    isServidor: true,
    authenticationSub: new BehaviorSubject<boolean>(null),
    // El real: si cambia la regla de MainService, el spec la sigue.
    tieneAlgunRol: MainService.prototype.tieneAlgunRol,
  };
}

function layout(main: any): DefaultComponent {
  const tabService: any = { tabSub: new Subject() };
  return new DefaultComponent(tabService, null, null, main, null, null, null, null, null, null);
}

describe("Acciones solo para ADMIN", () => {
  it("«Crear Notificación» sigue al usuario de cada sesión", () => {
    const main = mainServiceCon(null);
    const c = layout(main);
    c.ngOnInit();
    expect(c.esAdmin).toBeFalse();

    main.usuarioActual = { nickname: "MAURO", roles: ["ADMIN"] };
    main.authenticationSub.next(true);
    expect(c.esAdmin).toBeTrue();

    main.usuarioActual = null;
    main.authenticationSub.next(false);
    expect(c.esAdmin).toBeFalse();

    main.usuarioActual = { nickname: "PRUEBANR", roles: ["VER TRANSFERENCIA"] };
    main.authenticationSub.next(true);
    expect(c.esAdmin).toBeFalse();
  });

  it("el engranaje de devoluciones se ve solo con ADMIN", () => {
    const config: any = { onGet: () => of(null) };
    const dashboard: any = new Proxy({}, { get: () => () => of(null) });
    const tabService: any = { onTabReactivada: () => new Subject() };
    const abrir = (usuario) => {
      const c = new DevolucionComponent(tabService, mainServiceCon(usuario), dashboard, config, null, null);
      // Solo interesa el flag: los paneles se cargan aparte.
      (c as any).iniciar = () => {};
      c.ngOnInit();
      return c.esAdmin;
    };
    expect(abrir({ nickname: "PRUEBANR", roles: ["CREAR TRANSFERENCIA"] })).toBeFalse();
    expect(abrir({ nickname: "MAURO", roles: ["ADMIN"] })).toBeTrue();
    expect(abrir({ nickname: "ADMIN", roles: [] })).toBeTrue();
  });
});

describe("Novedades de la versión al iniciar sesión", () => {
  const NOVEDADES = { version: "4.2.0-beta.17", nuevo: ["caja: algo nuevo"], corregido: [] };
  let main: any;
  let dialog: { open: jasmine.Spy };
  let notificaciones: { openWarn: jasmine.Spy };

  function layoutConNovedades(novedades = NOVEDADES): DefaultComponent {
    const tabService: any = { tabSub: new Subject() };
    dialog = { open: jasmine.createSpy("open") };
    notificaciones = { openWarn: jasmine.createSpy("openWarn") };
    const c = new DefaultComponent(tabService, dialog as any, null, main, null, null, null, notificaciones as any, null, null);
    c.novedades = novedades;
    c.ngOnInit();
    return c;
  }

  const limpiar = () => {
    localStorage.removeItem("novedades-vista-990001");
    localStorage.removeItem("novedades-vista-990002");
  };
  beforeEach(limpiar);
  afterEach(limpiar);

  it("a un ADMIN se las abre una sola vez aunque la sesión emita varias veces", () => {
    main = mainServiceCon({ id: 990001, nickname: "MAURO", roles: ["ADMIN"] } as any);
    layoutConNovedades();
    main.authenticationSub.next(true);
    main.authenticationSub.next(true);
    expect(dialog.open).toHaveBeenCalledTimes(1);
    expect(dialog.open.calls.argsFor(0)[1].data).toBe(NOVEDADES);
    expect(localStorage.getItem("novedades-vista-990001")).toBe("4.2.0-beta.17");
  });

  it("ya vistas en esta PC no se vuelven a abrir; otro ADMIN sí las ve", () => {
    localStorage.setItem("novedades-vista-990001", "4.2.0-beta.17");
    main = mainServiceCon({ id: 990001, nickname: "MAURO", roles: ["ADMIN"] } as any);
    layoutConNovedades();
    main.authenticationSub.next(true);
    expect(dialog.open).not.toHaveBeenCalled();

    main.usuarioActual = { id: 990002, nickname: "ADMIN", roles: [] };
    main.authenticationSub.next(true);
    expect(dialog.open).toHaveBeenCalledTimes(1);
  });

  it("sin ADMIN, sin usuario cargado o sin novedades no se abre nada", () => {
    const casos = [
      { usuario: { id: 990001, nickname: "PRUEBANR", roles: ["VER TRANSFERENCIA"] }, novedades: NOVEDADES },
      { usuario: { nickname: "MAURO", roles: ["ADMIN"] }, novedades: NOVEDADES },
      { usuario: { id: 990001, nickname: "MAURO", roles: ["ADMIN"] }, novedades: null },
    ];
    for (const caso of casos) {
      main = mainServiceCon(caso.usuario as any);
      layoutConNovedades(caso.novedades);
      main.authenticationSub.next(true);
      expect(dialog.open).not.toHaveBeenCalled();
    }
    expect(localStorage.getItem("novedades-vista-990001")).toBeNull();
  });

  it("desde el menú «Version»: al ADMIN se las vuelve a abrir aunque ya las haya visto", () => {
    localStorage.setItem("novedades-vista-990001", "4.2.0-beta.17");
    main = mainServiceCon({ id: 990001, nickname: "MAURO", roles: ["ADMIN"] } as any);
    const c = layoutConNovedades();
    main.authenticationSub.next(true);
    expect(dialog.open).not.toHaveBeenCalled();

    c.verNovedades();
    expect(dialog.open).toHaveBeenCalledTimes(1);
    expect(notificaciones.openWarn).not.toHaveBeenCalled();
  });

  it("desde el menú «Version»: sin ADMIN o sin notas avisa y no abre nada", () => {
    main = mainServiceCon({ id: 990001, nickname: "PRUEBANR", roles: ["VER TRANSFERENCIA"] } as any);
    let c = layoutConNovedades();
    main.authenticationSub.next(true);
    c.verNovedades();
    expect(notificaciones.openWarn).toHaveBeenCalledWith("SOLO LOS ADMINISTRADORES PUEDEN VER LAS NOVEDADES.");

    main = mainServiceCon(null);
    c = layoutConNovedades();
    c.verNovedades();
    expect(notificaciones.openWarn).toHaveBeenCalledWith("SOLO LOS ADMINISTRADORES PUEDEN VER LAS NOVEDADES.");

    main = mainServiceCon({ id: 990001, nickname: "MAURO", roles: ["ADMIN"] } as any);
    c = layoutConNovedades(null);
    main.authenticationSub.next(true);
    c.verNovedades();
    expect(notificaciones.openWarn).toHaveBeenCalledWith("ESTA VERSIÓN NO TIENE NOVEDADES PARA MOSTRAR.");
    expect(dialog.open).not.toHaveBeenCalled();
  });
});
