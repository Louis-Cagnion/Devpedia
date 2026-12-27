let fois x y = x * y             (* type : int -> int -> int *)
let tripler = fois 3             (* x est fixé à 3 ; type : int -> int *)
let douze = tripler 4            (* y vaut 4 : douze = 12 *)

let diviser a b = a / b          (* division entière de a par b *)
let diviser_dix = diviser 10     (* fixe a, le nombre divisé, et non le diviseur *)
let cinq = diviser_dix 2         (* 10 / 2 = 5 *)
