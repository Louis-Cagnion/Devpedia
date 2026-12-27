let resultat = print_endline "bonjour"    (* affiche bonjour ; resultat vaut () *)
let () = print_endline "fini"             (* exige que la partie droite soit de type unit *)
let saluer () = print_endline "salut"     (* type : unit -> unit *)
let () = saluer ()                        (* () en argument : c'est l'appel qui affiche *)
