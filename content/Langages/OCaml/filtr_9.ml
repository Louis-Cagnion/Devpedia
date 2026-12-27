let meilleur = ref None                    (* aucune annotation nécessaire *)

let proposer nom score =
  match !meilleur with                     (* ! lit le contenu de la case *)
  | None -> meilleur := Some (nom, score)  (* premier candidat : pris sans comparaison *)
  | Some (_, ancien) ->
      if score > ancien then meilleur := Some (nom, score)  (* mieux : on remplace *)

let () = proposer "Ana" 5                  (* Some ("Ana", 5) *)
let () = proposer "Bob" 8                  (* Some ("Bob", 8) *)
let () = proposer "Cid" 3                  (* inchangé *)
