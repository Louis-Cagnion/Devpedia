(* Style impératif : compteur mutable, boucle for sur un tableau *)
let somme_imperative tableau =
  let total = ref 0 in
  for i = 0 to Array.length tableau - 1 do
    total := !total + tableau.(i)
  done;
  !total

(* Style fonctionnel : récursion, aucune variable mutable *)
let rec somme_fonctionnelle = function
  | [] -> 0
  | tete :: reste -> tete + somme_fonctionnelle reste
