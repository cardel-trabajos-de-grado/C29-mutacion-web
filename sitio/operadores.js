// Qué cambia cada operador, un ejemplo y la pista que se da cuando su mutante sobrevive.
const fila = (nombre, hace, antes, despues, pista) => ({ nombre, hace, antes, despues, pista });

export const OPERADORES = {
  AOR: fila("Cambio de operador aritmético", "Pone otra operación: suma por resta, producto por división o potencia, residuo por producto. También cambia el signo de -x.", "a + b", "a - b", "Busca datos con los que las dos operaciones den distinto. Con 2 y 2, multiplicar y elevar dan 4."),
  AOD: fila("Borrado de signo", "Quita el signo de un número o una variable.", "-x", "x", "Prueba con un valor distinto de cero y revisa el signo del resultado."),
  ASR: fila("Cambio de asignación", "Cambia la operación de una asignación abreviada.", "total += x", "total -= x", "Comprueba el valor acumulado después de varias vueltas."),
  BCR: fila("Cambio entre break y continue", "Reemplaza break por continue, o al revés.", "break", "continue", "Usa una entrada que tenga más elementos después del punto donde el ciclo se detiene."),
  COD: fila("Borrado de negación", "Quita un not.", "if not activo:", "if activo:", "Falta una prueba para cada valor de esa condición."),
  COI: fila("Negación de condición", "Niega la condición de un if, un while o un in.", "if a == b:", "if not (a == b):", "Ninguna prueba nota qué rama se toma. Comprueba el resultado de las dos."),
  CRP: fila("Cambio de constante", "Suma 1 a un número escrito en el código, sin mirar su signo, o cambia un texto por otro o por uno vacío.", "return 100", "return 101", "Escribe una prueba que pase por esa línea y compare el valor exacto."),
  DDL: fila("Borrado de decorador", "Quita el decorador de una función.", "@property", "", "Usa la función tal como la deja el decorador."),
  EHD: fila("Relanzar la excepción", "El except vuelve a lanzar el error en lugar de atenderlo.", "except E: return 0", "except E: raise", "Escribe una prueba que provoque el error y revise la respuesta."),
  EXS: fila("Silenciar la excepción", "El except no hace nada.", "except E: return 0", "except E: pass", "Provoca el error y comprueba lo que devuelve la función."),
  IHD: fila("Borrado de atributo redefinido", "Quita el atributo con el que una clase reemplaza el de su clase base.", "iva = 5", "pass", "Comprueba el valor del atributo en la clase hija."),
  IOD: fila("Borrado de método redefinido", "Quita el método con el que una clase reemplaza el de su clase base.", "def area(self): ...", "pass", "Llama el método desde la clase hija y compara el resultado."),
  IOP: fila("Cambio de lugar de super", "Mueve la llamada a super() al principio o al final del método.", "super().f(); x = 1", "x = 1; super().f()", "Revisa el estado del objeto cuando el método de la clase base también lo modifica."),
  LCR: fila("Cambio entre and y or", "Reemplaza and por or, o al revés.", "a and b", "a or b", "Prueba un caso en el que solo se cumpla una de las dos condiciones."),
  LOD: fila("Borrado de complemento de bits", "Quita el operador ~.", "~x", "x", "Compara el valor exacto del resultado."),
  LOR: fila("Cambio de operador de bits", "Pone otra operación de bits.", "a & b", "a | b", "Usa números cuyos bits sean distintos."),
  ROR: fila("Cambio de comparación", "Invierte una comparación o mueve su borde.", "x >= 3", "x > 3", "Prueba el valor del borde: el número exacto con el que se compara."),
  SCD: fila("Borrado de super", "Quita la llamada a super().", "super().f()", "pass", "Comprueba algo de lo que hace el método de la clase base."),
  SCI: fila("Inserción de super", "Agrega una llamada a super() donde no la había.", "x = 1", "super().f(); x = 1", "Comprueba que el objeto no reciba los cambios de la clase base."),
  SIR: fila("Recorte de rebanada", "Quita uno de los límites de una rebanada.", "datos[1:n]", "datos[:n]", "Usa una lista con elementos a los dos lados del límite."),
  CDI: fila("Inserción de @classmethod", "Vuelve método de clase un método normal.", "def f(self):", "@classmethod", "Llama el método en un objeto con estado propio."),
  SDI: fila("Inserción de @staticmethod", "Vuelve estático un método normal.", "def f(self):", "@staticmethod", "Llama el método en un objeto."),
  OIL: fila("Ciclo de una vuelta", "Detiene el ciclo después de la primera vuelta.", "for x in xs: f(x)", "for x in xs: f(x); break", "Usa una lista con más de un elemento."),
  ZIL: fila("Ciclo sin vueltas", "Detiene el ciclo antes de hacer algo.", "for x in xs: f(x)", "for x in xs: break", "Usa una lista que no esté vacía y revisa el resultado."),
  RIL: fila("Ciclo al revés", "Recorre los elementos en orden inverso.", "for x in xs:", "for x in reversed(list(xs)):", "Comprueba el orden, si el orden importa. Si no importa, el mutante es equivalente."),
  SDL: fila("Borrado de instrucción", "Reemplaza una instrucción por pass.", "total = 0", "pass", "Ninguna prueba depende de esa instrucción. Comprueba su efecto."),
  SVD: fila("Borrado de self", "Usa una variable suelta en lugar del atributo.", "self.x", "x", "Ejecuta esa línea en alguna prueba."),
};
export const EXPERIMENTALES = ["CDI", "SDI", "OIL", "ZIL", "RIL", "SDL", "SVD"];
