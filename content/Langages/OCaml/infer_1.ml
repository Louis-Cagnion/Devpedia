let double x = x + x
(* '+' impose : x est int, et le résultat est int *)
(* -> double : int -> int *)

let appliquer_deux_fois f x = f (f x)
(* f doit accepter le type qu'elle renvoie -- aucune contrainte ne fixe LEQUEL *)
(* -> appliquer_deux_fois : ('a -> 'a) -> 'a -> 'a *)
