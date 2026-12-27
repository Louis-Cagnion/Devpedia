type forme =
  | Cercle of float                      (* un nombre : le rayon *)
  | Rectangle of float * float           (* deux nombres : largeur et hauteur *)

let largeur f =
  match f with
  | Rectangle (l, _) -> l                (* _ ignore la hauteur *)
  | Cercle r -> 2.0 *. r                 (* le diamètre ; *. multiplie des flottants *)

type interrupteur = Eteint | Allume

let bilan a b =
  match a, b with                        (* deux valeurs filtrées à la fois *)
  | Allume, Allume -> "les deux"         (* un cas par couple de valeurs *)
  | Eteint, Eteint -> "aucun"
  | _ -> "un seul"                       (* tous les autres couples *)

type point = Point of float * float

let somme p =
  let Point (x, y) = p in                (* un motif s'écrit aussi dans un let *)
  x +. y                                 (* +. additionne des flottants *)
