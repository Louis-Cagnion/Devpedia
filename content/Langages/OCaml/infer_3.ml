let aire (l : int) (h : int) = l * h   (* annotations sans effet : * impose déjà int *)
let aire_courte l h = l * h            (* même type : int -> int -> int *)

let premier a b = a                    (* rien n'est imposé : 'a -> 'b -> 'a *)
let texte = premier "x" "y"            (* accepté : "x" *)

let premier_entier (a : int) b = a     (* type : int -> 'a -> int *)
let refus = premier_entier "x" "y"     (* refusé : "x" n'est pas un int *)
