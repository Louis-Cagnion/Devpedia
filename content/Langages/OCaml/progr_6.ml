let x = 5 in
let x = x + 1 in  (* nouvelle liaison, ne modifie PAS le x précédent *)
print_int x       (* 6 *)
