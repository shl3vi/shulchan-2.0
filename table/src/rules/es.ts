import type { Copy } from "./types.js";
import { YATZY_VARIANTS } from "./yatzyVariants.js";

export const es: Copy = {
  ui: {
    eyebrow: "Reglas del juego",
    minRead: "{n} min de lectura",
    rules: "Reglas",
    home: "Inicio",
    onThisPage: "En esta página",
    quick: "Las reglas en 30 segundos",
    tip: "Consejo",
    app: "En LOOCHKA",
    faq: "Preguntas frecuentes",
    others: "Reglas de los otros juegos",
    readRules: "Leer las reglas de {game}",
    getApp: "Descargar la app",
    hubTitle: "Reglas de los juegos",
    hubMetaTitle: "Reglas: backgammon, póker, Yatzy y Rummy | LOOCHKA",
    hubDescription: "Reglas claras y completas de backgammon, póker Texas Hold’em, Yatzy y Rummy Tiles. Aprende a jugar en minutos y abre una mesa con amigos.",
    hubLede: "Reglas claras y completas de cada juego de LOOCHKA. Léelas antes de sentarte o ábrelas desde el menú de la mesa en plena partida.",
    hubCtaTitle: "¿Ya sabes las reglas? Abre una mesa.",
    hubCtaBody: "Envía el enlace a un amigo y jugad cara a cara, con vídeo y voz.",
    checked: "Reglas comprobadas con el juego el 18 de diciembre de 2026.",
  },
  games: {
    backgammon: {
      name: "Backgammon",
      title: "Cómo jugar al backgammon",
      metaTitle: "Cómo jugar al backgammon: reglas para principiantes | LOOCHKA",
      description: "Reglas del backgammon explicadas fácil: preparación, movimientos, comer fichas, sacar fichas, el cubo doblador y la puntuación, con un diagrama.",
      lede: "Lleva tus 15 fichas alrededor del tablero y sácalas todas antes que tu rival. Aquí tienes todas las reglas, en palabras sencillas.",
      facts: [["2", "jugadores"], ["15", "fichas cada uno"], ["20 min", "por partida"]],
      figure: "La posición inicial. Las claras (crema) avanzan hacia abajo a la derecha y las oscuras hacia arriba a la derecha.",
      summary: "Lleva 15 fichas a casa y sácalas primero. Comer fichas, la barra y el cubo doblador.",
      players: "2 jugadores",
      length: "Unos 20 min",
      quick: [
        ["Objetivo", "Saca tus 15 fichas antes que nadie."],
        ["Mover", "Cada dado mueve una ficha ese número de puntas, a una punta abierta."],
        ["Dobles", "Mueves cuatro veces."],
        ["Comer", "Una ficha sola que pisas va a la barra y debe volver a entrar primero."],
        ["Final", "Lleva las 15 a tu casa y luego sácalas."],
      ],
      sections: [
        { id: "goal", title: "El objetivo", blocks: [{ p: "Cada jugador tiene **15 fichas**. Las mueves por el tablero, en un solo sentido, hasta tu **casa**, y luego las sacas. Gana quien saca primero las 15." }] },
        {
          id: "setup",
          title: "Preparación",
          blocks: [
            { p: "El tablero tiene 24 triángulos llamados **puntas**, seis en cada cuadrante. Tu casa es el último cuadrante del recorrido. Cada jugador empieza con fichas en cuatro puntas:" },
            { list: ["**2** en tu punta 24, la más lejana de casa", "**5** en tu punta 13", "**3** en tu punta 8", "**5** en tu punta 6, dentro de tu casa"] },
            { app: "El tablero se prepara solo. Las claras avanzan hacia abajo a la derecha y las oscuras hacia arriba a la derecha." },
          ],
        },
        {
          id: "first",
          title: "Quién empieza",
          blocks: [
            { p: "Cada jugador tira un dado. Empieza el número más alto. Si salen iguales, se vuelve a tirar." },
            { app: "Quien gana la tirada inicial tira luego los dos dados en su primer turno. Toca el cubilete para tirar." },
          ],
        },
        {
          id: "moving",
          title: "Mover las fichas",
          blocks: [
            {
              steps: [
                ["Tira dos dados", "Cada dado es un movimiento distinto. Un 5 y un 3: una ficha avanza 5 y otra 3, o una misma ficha avanza 5 y luego 3."],
                ["Solo a una punta abierta", "Una punta está abierta si está vacía, tiene fichas tuyas o solo una del rival. Dos o más del rival la bloquean."],
                ["Los dobles cuentan dos veces", "Si sacas 4 y 4, mueves cuatro veces 4."],
                ["Usa los dos dados si puedes", "Si solo puedes jugar un dado, júgalo. Si puedes jugar cualquiera pero no los dos, juega el más alto. Si no puedes jugar ninguno, pasas el turno."],
              ],
            },
            { tip: "Dos fichas tuyas en una punta la hacen segura. Una fila de puntas así bloquea a tu rival." },
          ],
        },
        {
          id: "hitting",
          title: "Comer fichas y la barra",
          blocks: [
            { p: "Una ficha sola en una punta es una **ficha suelta**. Si caes en ella, la **comes**: va a la **barra**, en el centro del tablero." },
            { p: "Quien tiene una ficha en la barra debe hacerla entrar primero, en la casa del rival, en la punta que marca un dado. Si los dos números están bloqueados, pierde todo el turno." },
          ],
        },
        {
          id: "bearing-off",
          title: "Sacar fichas",
          blocks: [
            { p: "Cuando tus 15 fichas están en tu casa, puedes empezar a sacarlas. Un 4 saca una ficha de la punta 4. También puedes usar un dado para moverte dentro de casa." },
            { p: "Si el dado es mayor que tu ficha más lejana, saca de tu punta más alta. Si te comen una ficha mientras sacas, debe volver a casa antes de seguir sacando." },
          ],
        },
        {
          id: "cube",
          title: "El cubo doblador",
          blocks: [
            { p: "El cubo sube la apuesta. Al empezar tu turno, antes de tirar, puedes proponer doblar." },
            { list: ["**Aceptar:** la partida sigue al doble y el rival se queda el cubo. Solo él puede doblar la próxima vez.", "**Rechazar:** se rinde y pierde con la apuesta actual."] },
            { p: "El cubo sube 2, 4, 8, 16, 32, 64." },
          ],
        },
        {
          id: "scoring",
          title: "Ganar y puntuar",
          blocks: [
            {
              table: {
                caption: "Puntos ganados, antes del cubo",
                head: ["Resultado", "Cuándo", "Puntos"],
                rows: [
                  ["Partida simple", "El perdedor ha sacado al menos una ficha", "1"],
                  ["Gammon", "El perdedor no ha sacado ninguna ficha", "2"],
                  ["Backgammon", "Ninguna ficha fuera, y una aún en la barra o en la casa del ganador", "3"],
                ],
              },
            },
            { p: "Multiplica por el número del cubo doblador. Un gammon con el cubo en 4 vale 8." },
          ],
        },
      ],
      faq: [
        ["¿Puedo saltarme un movimiento que no me gusta?", "No. Si hay un movimiento legal, hay que jugarlo, aunque perjudique tu posición."],
        ["¿Qué pasa si no puedo mover?", "Pasas el turno y los dados van a tu rival."],
        ["¿Quién puede doblar primero?", "Cualquiera de los dos, al empezar su turno, mientras el cubo esté en el centro."],
        ["¿El backgammon es suerte o habilidad?", "Las dos cosas. Los dados deciden cada tirada, pero el mejor jugador gana muchas más veces a lo largo de muchas partidas."],
        ["¿En LOOCHKA se juega con dinero?", "No. Las fichas y los puntos solo sirven para llevar la cuenta entre amigos."],
      ],
      cta: "Abrir una mesa de backgammon",
    },
    poker: {
      name: "Póker Texas Hold’em",
      title: "Cómo jugar al póker Texas Hold’em",
      metaTitle: "Reglas del póker Texas Hold’em y jugadas | LOOCHKA",
      description: "Reglas del Texas Hold’em sin límite explicadas fácil: ciegas, las cuatro rondas de apuestas, all-in, botes secundarios, el showdown y todas las jugadas.",
      lede: "Dos cartas propias, cinco comunitarias y cuatro rondas de apuestas. Forma la mejor mano de cinco cartas, o haz que todos los demás se retiren.",
      facts: [["2–9", "jugadores"], ["2 + 5", "cartas"], ["3 min", "por mano"]],
      figure: "Tus dos cartas propias y las cinco comunitarias de la mesa. Juntas: una escalera del ocho a la reina.",
      summary: "Dos cartas propias, cinco comunitarias y cuatro rondas de apuestas. Jugadas desde carta alta hasta escalera real.",
      players: "2–9 jugadores",
      length: "Unos 3 min por mano",
      quick: [
        ["Objetivo", "Gana fichas: enseña la mejor mano o sé el último en pie."],
        ["Cartas", "Dos tuyas, más cinco comunitarias para todos."],
        ["Apuestas", "Cuatro rondas. Retirarse, pasar, igualar, apostar o subir."],
        ["Sin límite", "Puedes apostar todas tus fichas en cualquier momento."],
        ["Showdown", "Las mejores cinco de tus siete cartas ganan el bote."],
      ],
      sections: [
        { id: "goal", title: "El objetivo", blocks: [{ p: "Ganar las fichas del centro, el **bote**. Hay dos formas: tener la mejor mano de cinco cartas cuando se enseñan, o apostar de forma que todos los demás se **retiren**." }] },
        {
          id: "blinds",
          title: "Asientos, repartidor y ciegas",
          blocks: [
            { p: "En la mesa se sientan hasta nueve jugadores. Uno de los asientos tiene el **botón de repartidor**, que se mueve un asiento a la izquierda después de cada mano." },
            { p: "Antes de repartir, los dos jugadores a la izquierda del botón ponen apuestas obligatorias llamadas **ciegas**. Primero la **ciega pequeña** y después la **ciega grande**, que es el doble." },
            { app: "El administrador de la mesa fija las ciegas. Un cambio hecho durante una mano se aplica desde la siguiente." },
          ],
        },
        {
          id: "rounds",
          title: "El reparto y las cuatro rondas de apuestas",
          blocks: [
            {
              steps: [
                ["Pre-flop", "Cada jugador recibe dos cartas propias boca abajo. Empieza a apostar el jugador a la izquierda de la ciega grande."],
                ["El flop", "Se destapan tres cartas comunitarias en el centro. Otra ronda de apuestas, empezando a la izquierda del botón."],
                ["El turn", "Una cuarta carta comunitaria y otra ronda de apuestas."],
                ["El river", "La quinta y última carta comunitaria, y una última ronda de apuestas."],
              ],
            },
          ],
        },
        {
          id: "actions",
          title: "Qué puedes hacer en tu turno",
          blocks: [
            { list: ["**Retirarse (fold):** dejas tus cartas y lo que hayas apostado en esta mano.", "**Pasar (check):** no apuestas, si nadie ha apostado en esta ronda.", "**Igualar (call):** pones lo necesario para igualar la apuesta mayor.", "**Apostar (bet):** pones las primeras fichas de la ronda.", "**Subir (raise):** pones más que la apuesta mayor, y los demás deben igualar."] },
            { p: "Una ronda termina cuando todos los que siguen han puesto lo mismo, o cuando todos los demás se han retirado." },
          ],
        },
        {
          id: "no-limit",
          title: "Sin límite, all-in y botes secundarios",
          blocks: [
            { p: "En el Hold’em **sin límite** puedes apostar cualquier cantidad, hasta todas tus fichas. La apuesta mínima es la ciega grande, y una subida debe ser al menos tan grande como la apuesta o subida anterior." },
            { p: "Poner todas tus fichas es ir **all-in**. Aún puedes ganar la parte del bote que igualaste. Lo que se apueste por encima va a un **bote secundario**, que solo juegan quienes pusieron fichas en él." },
          ],
        },
        {
          id: "showdown",
          title: "El showdown",
          blocks: [
            { p: "Si después del river quedan dos o más jugadores, se enseñan las cartas. Cada uno forma la mejor mano de cinco cartas con sus dos cartas y las cinco de la mesa. Puedes usar las dos, una o ninguna." },
            { p: "La mejor mano gana el bote. Las manos iguales lo reparten. Los palos no tienen orden: un color de corazones y uno de picas con las mismas cartas empatan." },
          ],
        },
        {
          id: "hands",
          title: "Jugadas del póker, de mayor a menor",
          blocks: [
            {
              table: {
                caption: "De la más fuerte a la más débil",
                head: ["Jugada", "Qué es", "Ejemplo"],
                rows: [
                  ["Escalera real", "As, rey, reina, jota y diez del mismo palo", "A♠ K♠ Q♠ J♠ 10♠"],
                  ["Escalera de color", "Cinco seguidas del mismo palo", "9♥ 8♥ 7♥ 6♥ 5♥"],
                  ["Póker", "Cuatro cartas del mismo valor", "Q♣ Q♦ Q♥ Q♠ 7♦"],
                  ["Full", "Tres de un valor y dos de otro", "8♠ 8♦ 8♥ K♣ K♠"],
                  ["Color", "Cinco cartas del mismo palo, no seguidas", "A♦ J♦ 9♦ 6♦ 2♦"],
                  ["Escalera", "Cinco seguidas de palos distintos", "10♣ 9♦ 8♠ 7♥ 6♣"],
                  ["Trío", "Tres cartas del mismo valor", "5♥ 5♣ 5♠ K♦ 2♣"],
                  ["Doble pareja", "Dos parejas de valores distintos", "J♠ J♥ 4♦ 4♣ A♠"],
                  ["Pareja", "Dos cartas del mismo valor", "10♥ 10♠ K♣ 7♦ 3♠"],
                  ["Carta alta", "Nada de lo anterior. Cuenta la carta más alta", "A♣ Q♦ 9♠ 6♥ 3♣"],
                ],
              },
            },
            { tip: "Si dos manos son del mismo tipo, ganan las cartas más altas. ¿Dos parejas de reyes? Decide la siguiente carta, el kicker." },
          ],
        },
        {
          id: "chips",
          title: "Fichas, entradas y recompras",
          blocks: [
            { p: "Eliges tu entrada al sentarte. El administrador decide si se pueden comprar más fichas en cualquier momento, solo al quedarse sin ellas o nunca." },
            { app: "Compra más fichas desde el menú de la mesa, si la mesa lo permite. Las fichas son del juego. No son dinero." },
          ],
        },
      ],
      faq: [
        ["¿El as cuenta como bajo?", "Sí, en una sola mano: la escalera A-2-3-4-5. En todo lo demás el as es la carta más alta."],
        ["¿Y si dos jugadores tienen la misma mano?", "Deciden las cartas más altas, una por una. Si las cinco cartas son del mismo valor, se reparte el bote."],
        ["¿Puedo pasar después de que alguien apueste?", "No. Si hay una apuesta en la ronda, tienes que igualar, subir o retirarte."],
        ["¿Tengo que enseñar mis cartas?", "Solo en el showdown. Si todos los demás se retiran, ganas sin enseñarlas."],
        ["¿El póker de LOOCHKA es con dinero?", "No. Las fichas son del juego y no se pueden cobrar."],
      ],
      cta: "Abrir una mesa de póker",
    },
    yatzy: {
      name: "Yatzy",
      title: "Cómo jugar al Yatzy",
      metaTitle: "Cómo jugar al Yatzy: reglas, puntuación y bonos | LOOCHKA",
      description: "Reglas del Yatzy explicadas fácil: tres tiradas por turno, las 13 casillas, el bono de 35 al llegar a 63, el quíntuple y el bono de 100 puntos.",
      lede: "Tira cinco dados hasta tres veces por turno y anótalos en una de 13 casillas. Tras 13 rondas, gana el total más alto.",
      facts: [["1–6", "jugadores"], ["5", "dados"], ["13", "rondas"]],
      figure: "Cinco dados seguidos, del dos al seis: una escalera grande, que vale 40.",
      summary: "Tira cinco dados hasta tres veces por turno y llena 13 casillas. Bono al llegar a 63 y 100 por cada quíntuple extra.",
      players: "1–6 jugadores",
      length: "Unos 25 min",
      quick: [
        ["Turno", "Tira hasta tres veces. Guarda dados entre tiradas."],
        ["Anotar", "Anota los dados en una casilla vacía, aunque sea un 0."],
        ["Arriba", "63 o más en las seis casillas de arriba suma 35."],
        ["Yatzy", "Cinco iguales son un Yatzy: 50, y cada uno extra 100."],
        ["Final", "Tras 13 rondas gana el total más alto."],
      ],
      sections: [
        { id: "goal", title: "El objetivo", blocks: [{ p: "Cada jugador tiene una hoja con **13 casillas**. En cada turno llenas una. Cuando todas están llenas, gana quien tiene el total más alto. Los empates comparten la victoria." }] },
        {
          id: "turn",
          title: "Tu turno",
          blocks: [
            {
              steps: [
                ["Tira los cinco dados", "Esa es tu primera tirada."],
                ["Guarda lo que te guste", "Aparta los dados que quieras guardar y vuelve a tirar el resto. Puedes hacerlo dos veces, tres tiradas en total. Puedes parar antes."],
                ["Anota en una casilla", "Elige una casilla vacía para los dados con los que terminas. Si no encajan, igualmente llenas una casilla, con 0."],
              ],
            },
            { app: "Toca un dado para guardarlo y tócalo otra vez para soltarlo. La hoja muestra cuánto valdría cada casilla." },
          ],
        },
        {
          id: "top",
          title: "La parte de arriba",
          blocks: [
            { p: "Seis casillas, una para cada número. Cada una cuenta solo los dados que muestran su número. Tres cuatros en la casilla de cuatros valen 12." },
            { p: "Si tus seis casillas de arriba suman **63 o más**, recibes un **bono de 35 puntos**. Son tres de cada número." },
          ],
        },
        {
          id: "bottom",
          title: "La parte de abajo",
          blocks: [
            {
              table: {
                caption: "Qué necesita cada casilla y cuánto vale",
                head: ["Casilla", "Necesita", "Vale"],
                rows: [
                  ["Trío", "Al menos tres dados iguales", "Suma de los cinco"],
                  ["Póker", "Al menos cuatro dados iguales", "Suma de los cinco"],
                  ["Full", "Tres de un número y dos de otro", "25"],
                  ["Escalera pequeña", "Cuatro números seguidos", "30"],
                  ["Escalera grande", "Cinco números seguidos", "40"],
                  ["Yatzy", "Los cinco dados iguales", "50"],
                  ["Chance", "Cualquier cosa", "Suma de los cinco"],
                ],
              },
            },
          ],
        },
        {
          id: "five",
          title: "Bono de Yatzy y comodín",
          blocks: [
            { p: "Si vuelves a sacar un Yatzy cuando tu casilla de Yatzy ya tiene 50, ganas un **bono de 100 puntos**, cada vez." },
            { p: "Una vez llena esa casilla, con 50 o con 0, un Yatzy también sirve de **comodín**: puede llenar el full, la escalera pequeña o la grande con su puntuación completa." },
          ],
        },
        {
          id: "end",
          title: "Final de la partida",
          blocks: [
            { p: "Tras 13 rondas todas las casillas están llenas. Suma las de arriba, el bono de 35 si lo conseguiste, las de abajo y los bonos de 100. Gana el total más alto." },
            { tip: "Con una mala tirada al principio, usa la chance o una casilla que puedas sacrificar, y deja las grandes para después." },
          ],
        },
      ],
      faq: [
        ["¿Es Yatzy o Yahtzee?", "El Yatzy de LOOCHKA usa la hoja que mucha gente conoce como Yahtzee: full 25, escaleras 30 y 40, Yatzy 50 y los bonos."],
        ["¿Tengo que usar las tres tiradas?", "No. Puedes anotar después de la primera o la segunda."],
        ["¿Puedo anotar 0 a propósito?", "Sí. A veces es el mejor sitio para una tirada mala."],
        ["¿Puedo guardar dados de una tirada anterior?", "Sí. Los dados guardados siguen guardados hasta que los sueltas o anotas."],
        ["¿Puedo jugar solo?", "Sí. Una mesa de Yatzy funciona con un jugador y hasta seis."],
      ],
      cta: "Abrir una mesa de Yatzy",
    },
    "scandinavian-yatzy": YATZY_VARIANTS.es.sc,
    "maxi-yatzy": YATZY_VARIANTS.es.maxi,
    "rummy-tiles": {
      name: "Rummy Tiles",
      title: "Cómo jugar al Rummy Tiles",
      metaTitle: "Cómo jugar al rummy con fichas: reglas, escaleras y grupos | LOOCHKA",
      description: "Reglas del rummy con fichas explicadas fácil: 14 fichas por jugador, escaleras y grupos, la primera jugada de 30, comodines, reordenar la mesa y puntuación.",
      lede: "Forma escaleras y grupos con tus 14 fichas, reordena la mesa como quieras y sé el primero en vaciar tu atril.",
      facts: [["2–4", "jugadores"], ["14", "fichas cada uno"], ["30 min", "por partida"]],
      figure: "Una escalera: cuatro, cinco, seis y siete en rojo. Un grupo: tres nueves, cada uno de otro color.",
      summary: "Forma escaleras y grupos con tus 14 fichas. Tu primera jugada debe sumar 30. Vacía tu atril para ganar.",
      players: "2–4 jugadores",
      length: "Unos 30 min",
      quick: [
        ["Turno", "Juega fichas de tu atril o roba una."],
        ["Series", "Una escalera de un color o un grupo de un número."],
        ["Primera", "Tu primera jugada debe sumar 30 con tus propias fichas."],
        ["Mesa", "Después, mueve cualquier ficha de la mesa si todo queda bien."],
        ["Ganar", "Sé el primero en vaciar tu atril."],
      ],
      sections: [
        { id: "goal", title: "El objetivo", blocks: [{ p: "Deshacerte de todas las fichas de tu atril colocándolas en la mesa en **series** válidas. Gana el primero que vacía su atril." }] },
        {
          id: "tiles",
          title: "Las fichas y la preparación",
          blocks: [
            { p: "Hay **106 fichas**: los números del 1 al 13 en cuatro colores, rojo, azul, naranja y negro, dos de cada, más **dos comodines**." },
            { p: "Cada jugador recibe **14 fichas** en un atril que solo él ve. El resto queda boca abajo como pozo. Empieza un jugador al azar y los turnos siguen alrededor de la mesa." },
          ],
        },
        {
          id: "sets",
          title: "Escaleras y grupos",
          blocks: [
            {
              table: {
                caption: "Cada serie de la mesa debe ser una de estas",
                head: ["Serie", "Regla", "Ejemplo"],
                rows: [
                  ["Escalera", "Tres o más números seguidos, del mismo color. Después del 13 no vuelve el 1", "Rojo 4 5 6 7"],
                  ["Grupo", "Tres o cuatro fichas del mismo número, cada una de un color", "9 azul, rojo y negro"],
                  ["Comodín", "Sustituye a cualquier ficha que la serie necesite", "Azul 3 ★ 5"],
                ],
              },
            },
          ],
        },
        {
          id: "turn",
          title: "Tu turno",
          blocks: [
            {
              steps: [
                ["Juega o roba", "Coloca una o más fichas de tu atril, o roba una del pozo. Robar termina tu turno."],
                ["La mesa debe quedar bien", "Al terminar, cada serie de la mesa debe ser una escalera o un grupo válido."],
              ],
            },
          ],
        },
        {
          id: "first",
          title: "Tu primera jugada: 30 puntos",
          blocks: [
            { p: "Tu primera jugada se hace solo con fichas de tu atril, y las series que colocas deben sumar **al menos 30**. Cada ficha vale su número. Un comodín vale la ficha a la que sustituye." },
            { p: "Hasta que la hagas, no puedes tocar las series que ya están en la mesa." },
          ],
        },
        {
          id: "rearrange",
          title: "Reordenar la mesa",
          blocks: [
            { p: "Después de tu primera jugada, toda la mesa es tuya. Divide una escalera, añade a un grupo, pasa fichas de una serie a otra y forma series nuevas con fichas de tu atril." },
            { list: ["Debes añadir al menos una ficha de tu atril.", "Todas las series deben quedar bien al terminar.", "Las fichas de la mesa nunca vuelven a un atril."] },
            { tip: "Busca una escalera larga que puedas partir en dos para hacer sitio a una de tus fichas." },
          ],
        },
        {
          id: "scoring",
          title: "Final y puntuación",
          blocks: [
            { p: "Gana el primero que vacía su atril. Cada uno de los demás pierde el valor de las fichas que le quedan, y el ganador se lo lleva todo. Un comodín en el atril cuesta **30**." },
            { p: "Si se acaba el pozo, quien no puede jugar pasa. Si nadie puede jugar durante una vuelta entera, gana quien tiene el atril más bajo." },
          ],
        },
      ],
      faq: [
        ["¿Rummy Tiles es lo mismo que el Rummikub?", "Es el clásico rummy con fichas, jugado con el mismo tipo de fichas: números del 1 al 13 en cuatro colores y dos comodines."],
        ["¿Puedo usar fichas de la mesa en mi primera jugada?", "No. Los primeros 30 puntos deben salir de tu atril, sin cambiar la mesa."],
        ["¿Puede una escalera ir 12, 13, 1?", "No. Las escaleras terminan en el 13."],
        ["¿Puede un grupo tener dos fichas del mismo color?", "No. Cada ficha del grupo debe ser de un color distinto."],
        ["¿Qué pasa cuando el pozo está vacío?", "Si no puedes jugar, pasas. Una vuelta entera de pases termina la partida y gana el atril más bajo."],
      ],
      cta: "Abrir una mesa de Rummy Tiles",
    },
  },
};
