export type CodigoError =
  | 'no_encontrado'
  | 'datos_invalidos'
  | 'no_autorizado'
  | 'conflicto'
  | 'insuficiente'
  | 'limite'
  | 'pendiente'
  | 'suspendido';

export class ErrorDominio extends Error {
  readonly codigo: CodigoError;
  constructor(codigo: CodigoError, mensaje: string) {
    super(mensaje);
    this.codigo = codigo;
  }
}
