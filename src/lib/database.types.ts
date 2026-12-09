
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "anexos": {
                  Row: {
                    "autor_id": string | null,"compra_id": string | null,"created_at": string,"id": string,"path": string,"tarefa_id": string | null,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor_id"?: string | null,"compra_id"?: string | null,"created_at"?: string,"id"?: string,"path": string,"tarefa_id"?: string | null,"tipo"?: string
                  }
                  Update: {
                    "autor_id"?: string | null,"compra_id"?: string | null,"created_at"?: string,"id"?: string,"path"?: string,"tarefa_id"?: string | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "anexos_autor_id_fkey"
      columns: ["autor_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "anexos_compra_id_fkey"
      columns: ["compra_id"]
isOneToOne: false
      referencedRelation: "compras"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "anexos_tarefa_id_fkey"
      columns: ["tarefa_id"]
isOneToOne: false
      referencedRelation: "tarefas"
      referencedColumns: ["id"]
    }
                  ]
                },"codigos_login": {
                  Row: {
                    "codigo_hash": string,"codigo_visivel": string | null,"enviado_em": string,"expira_em": string,"pessoa_id": string,"tentativas": number
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo_hash": string,"codigo_visivel"?: string | null,"enviado_em"?: string,"expira_em": string,"pessoa_id": string,"tentativas"?: number
                  }
                  Update: {
                    "codigo_hash"?: string,"codigo_visivel"?: string | null,"enviado_em"?: string,"expira_em"?: string,"pessoa_id"?: string,"tentativas"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "codigos_login_pessoa_id_fkey"
      columns: ["pessoa_id"]
isOneToOne: true
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                },"compras": {
                  Row: {
                    "ata": string | null,"cancelada_em": string | null,"comprado_em": string | null,"created_at": string,"data_reuniao": string | null,"decisao_conselho": string | null,"fornecedor": string | null,"id": string,"itens": string,"justificativa_valor": string | null,"local_guarda": string | null,"obs_financeiro": string | null,"previsao": string | null,"recebido_em": string | null,"recebido_por": string | null,"retirado_em": string | null,"solicitante_id": string | null,"status": string,"tarefa_id": string,"updated_at": string,"urgente": boolean,"valor": number | null,"valor_aprovado": number | null,"valor_estimado": number | null,"via_conselho": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "ata"?: string | null,"cancelada_em"?: string | null,"comprado_em"?: string | null,"created_at"?: string,"data_reuniao"?: string | null,"decisao_conselho"?: string | null,"fornecedor"?: string | null,"id"?: string,"itens": string,"justificativa_valor"?: string | null,"local_guarda"?: string | null,"obs_financeiro"?: string | null,"previsao"?: string | null,"recebido_em"?: string | null,"recebido_por"?: string | null,"retirado_em"?: string | null,"solicitante_id"?: string | null,"status"?: string,"tarefa_id": string,"updated_at"?: string,"urgente"?: boolean,"valor"?: number | null,"valor_aprovado"?: number | null,"valor_estimado"?: number | null,"via_conselho"?: boolean
                  }
                  Update: {
                    "ata"?: string | null,"cancelada_em"?: string | null,"comprado_em"?: string | null,"created_at"?: string,"data_reuniao"?: string | null,"decisao_conselho"?: string | null,"fornecedor"?: string | null,"id"?: string,"itens"?: string,"justificativa_valor"?: string | null,"local_guarda"?: string | null,"obs_financeiro"?: string | null,"previsao"?: string | null,"recebido_em"?: string | null,"recebido_por"?: string | null,"retirado_em"?: string | null,"solicitante_id"?: string | null,"status"?: string,"tarefa_id"?: string,"updated_at"?: string,"urgente"?: boolean,"valor"?: number | null,"valor_aprovado"?: number | null,"valor_estimado"?: number | null,"via_conselho"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "compras_solicitante_id_fkey"
      columns: ["solicitante_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compras_tarefa_id_fkey"
      columns: ["tarefa_id"]
isOneToOne: false
      referencedRelation: "tarefas"
      referencedColumns: ["id"]
    }
                  ]
                },"config": {
                  Row: {
                    "id": number,"implantacao": Json,"limite_conselho": number,"modo_demo": boolean,"whatsapp_ativo": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"implantacao"?: Json,"limite_conselho"?: number,"modo_demo"?: boolean,"whatsapp_ativo"?: boolean
                  }
                  Update: {
                    "id"?: number,"implantacao"?: Json,"limite_conselho"?: number,"modo_demo"?: boolean,"whatsapp_ativo"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"convites": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"expira_em": string,"pessoa_id": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"expira_em": string,"pessoa_id": string,"token_hash": string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"expira_em"?: string,"pessoa_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "convites_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "convites_pessoa_id_fkey"
      columns: ["pessoa_id"]
isOneToOne: true
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                },"cultos": {
                  Row: {
                    "dia_semana": number,"espacos": (string)[],"hora_fim": string | null,"hora_inicio": string | null,"id": number,"nome": string,"periodo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "dia_semana": number,"espacos": (string)[],"hora_fim"?: string | null,"hora_inicio"?: string | null,"id"?: never,"nome": string,"periodo": string
                  }
                  Update: {
                    "dia_semana"?: number,"espacos"?: (string)[],"hora_fim"?: string | null,"hora_inicio"?: string | null,"id"?: never,"nome"?: string,"periodo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"erros_app": {
                  Row: {
                    "agente": string | null,"id": number,"mensagem": string,"pessoa_id": string | null,"pilha": string | null,"primeiro": string,"rota": string | null,"ultimo": string,"versao": string | null,"vezes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agente"?: string | null,"id"?: never,"mensagem": string,"pessoa_id"?: string | null,"pilha"?: string | null,"primeiro"?: string,"rota"?: string | null,"ultimo"?: string,"versao"?: string | null,"vezes"?: number
                  }
                  Update: {
                    "agente"?: string | null,"id"?: never,"mensagem"?: string,"pessoa_id"?: string | null,"pilha"?: string | null,"primeiro"?: string,"rota"?: string | null,"ultimo"?: string,"versao"?: string | null,"vezes"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "erros_app_pessoa_id_fkey"
      columns: ["pessoa_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                },"espacos": {
                  Row: {
                    "bairro": string | null,"cor": string,"curto": string,"grupo_rua": string,"id": string,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bairro"?: string | null,"cor": string,"curto": string,"grupo_rua": string,"id": string,"nome": string,"ordem"?: number
                  }
                  Update: {
                    "bairro"?: string | null,"cor"?: string,"curto"?: string,"grupo_rua"?: string,"id"?: string,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    
                  ]
                },"especialidades": {
                  Row: {
                    "id": string,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"nome": string,"ordem"?: number
                  }
                  Update: {
                    "id"?: string,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    
                  ]
                },"eventos": {
                  Row: {
                    "data": string,"espacos": (string)[],"hora_fim": string,"hora_inicio": string,"id": string,"nome": string,"origem": string
                  }
                  ComputedFields: never
                  Insert: {
                    "data": string,"espacos": (string)[],"hora_fim": string,"hora_inicio": string,"id"?: string,"nome": string,"origem"?: string
                  }
                  Update: {
                    "data"?: string,"espacos"?: (string)[],"hora_fim"?: string,"hora_inicio"?: string,"id"?: string,"nome"?: string,"origem"?: string
                  }
                  Relationships: [
                    
                  ]
                },"historico": {
                  Row: {
                    "autor": string,"compra_id": string | null,"created_at": string,"id": number,"tarefa_id": string | null,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor"?: string,"compra_id"?: string | null,"created_at"?: string,"id"?: never,"tarefa_id"?: string | null,"texto": string
                  }
                  Update: {
                    "autor"?: string,"compra_id"?: string | null,"created_at"?: string,"id"?: never,"tarefa_id"?: string | null,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "historico_compra_id_fkey"
      columns: ["compra_id"]
isOneToOne: false
      referencedRelation: "compras"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "historico_tarefa_id_fkey"
      columns: ["tarefa_id"]
isOneToOne: false
      referencedRelation: "tarefas"
      referencedColumns: ["id"]
    }
                  ]
                },"locais_guarda": {
                  Row: {
                    "ativo": boolean,"espaco_id": string | null,"id": number,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"espaco_id"?: string | null,"id"?: never,"nome": string,"ordem"?: number
                  }
                  Update: {
                    "ativo"?: boolean,"espaco_id"?: string | null,"id"?: never,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "locais_guarda_espaco_id_fkey"
      columns: ["espaco_id"]
isOneToOne: false
      referencedRelation: "espacos"
      referencedColumns: ["id"]
    }
                  ]
                },"notificacoes": {
                  Row: {
                    "created_at": string,"id": number,"lida": boolean,"link": string | null,"pessoa_id": string,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"lida"?: boolean,"link"?: string | null,"pessoa_id": string,"texto": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"lida"?: boolean,"link"?: string | null,"pessoa_id"?: string,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificacoes_pessoa_id_fkey"
      columns: ["pessoa_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                },"pessoas": {
                  Row: {
                    "ativo": boolean,"created_at": string,"demo": boolean,"empresa": string | null,"espaco_fixo": string | null,"especialidade": string | null,"id": string,"nome": string,"onboarding_em": string | null,"papeis": (string)[],"perfil_demo": string | null,"user_id": string | null,"vinculo": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"created_at"?: string,"demo"?: boolean,"empresa"?: string | null,"espaco_fixo"?: string | null,"especialidade"?: string | null,"id"?: string,"nome": string,"onboarding_em"?: string | null,"papeis"?: (string)[],"perfil_demo"?: string | null,"user_id"?: string | null,"vinculo"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "ativo"?: boolean,"created_at"?: string,"demo"?: boolean,"empresa"?: string | null,"espaco_fixo"?: string | null,"especialidade"?: string | null,"id"?: string,"nome"?: string,"onboarding_em"?: string | null,"papeis"?: (string)[],"perfil_demo"?: string | null,"user_id"?: string | null,"vinculo"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pessoas_espaco_fixo_fkey"
      columns: ["espaco_fixo"]
isOneToOne: false
      referencedRelation: "espacos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pessoas_especialidade_fkey"
      columns: ["especialidade"]
isOneToOne: false
      referencedRelation: "especialidades"
      referencedColumns: ["id"]
    }
                  ]
                },"planos_manutencao": {
                  Row: {
                    "antecedencia_dias": number,"ativo": boolean,"created_at": string,"descricao": string | null,"espaco_id": string,"especialidade": string,"exige_conferencia": boolean,"id": string,"intervalo_meses": number,"periodo": string,"pessoa_id": string | null,"proxima": string,"titulo": string,"ultima_gerada": string | null,"valor_servico": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "antecedencia_dias"?: number,"ativo"?: boolean,"created_at"?: string,"descricao"?: string | null,"espaco_id": string,"especialidade": string,"exige_conferencia"?: boolean,"id"?: string,"intervalo_meses": number,"periodo"?: string,"pessoa_id"?: string | null,"proxima": string,"titulo": string,"ultima_gerada"?: string | null,"valor_servico"?: number | null
                  }
                  Update: {
                    "antecedencia_dias"?: number,"ativo"?: boolean,"created_at"?: string,"descricao"?: string | null,"espaco_id"?: string,"especialidade"?: string,"exige_conferencia"?: boolean,"id"?: string,"intervalo_meses"?: number,"periodo"?: string,"pessoa_id"?: string | null,"proxima"?: string,"titulo"?: string,"ultima_gerada"?: string | null,"valor_servico"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "planos_manutencao_espaco_id_fkey"
      columns: ["espaco_id"]
isOneToOne: false
      referencedRelation: "espacos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "planos_manutencao_especialidade_fkey"
      columns: ["especialidade"]
isOneToOne: false
      referencedRelation: "especialidades"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "planos_manutencao_pessoa_id_fkey"
      columns: ["pessoa_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                },"projetos": {
                  Row: {
                    "created_at": string,"descricao": string | null,"espaco_id": string,"id": string,"nome": string,"orcamento": number | null,"prazo": string | null,"responsavel_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"descricao"?: string | null,"espaco_id": string,"id"?: string,"nome": string,"orcamento"?: number | null,"prazo"?: string | null,"responsavel_id"?: string | null,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"descricao"?: string | null,"espaco_id"?: string,"id"?: string,"nome"?: string,"orcamento"?: number | null,"prazo"?: string | null,"responsavel_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projetos_espaco_id_fkey"
      columns: ["espaco_id"]
isOneToOne: false
      referencedRelation: "espacos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projetos_responsavel_id_fkey"
      columns: ["responsavel_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                },"push_inscricoes": {
                  Row: {
                    "auth": string,"criado_em": string,"endpoint": string,"id": number,"p256dh": string,"pessoa_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"criado_em"?: string,"endpoint": string,"id"?: never,"p256dh": string,"pessoa_id": string
                  }
                  Update: {
                    "auth"?: string,"criado_em"?: string,"endpoint"?: string,"id"?: never,"p256dh"?: string,"pessoa_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_inscricoes_pessoa_id_fkey"
      columns: ["pessoa_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                },"tarefas": {
                  Row: {
                    "cancelada_em": string | null,"concluida_em": string | null,"conferida_em": string | null,"conferida_por": string | null,"created_at": string,"created_by": string | null,"data": string | null,"data_fim": string | null,"descricao": string | null,"equipe": (string)[],"espaco_id": string,"especialidade": string,"excecao_justificativa": string | null,"exige_conferencia": boolean,"hora_fim": string | null,"hora_inicio": string | null,"id": string,"motivo_cancelamento": string | null,"periodo": string,"pessoa_id": string | null,"plano_id": string | null,"prioridade": string,"projeto_id": string | null,"servico_pago_em": string | null,"servico_pago_por": string | null,"status": string,"titulo": string,"updated_at": string,"valor_servico": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelada_em"?: string | null,"concluida_em"?: string | null,"conferida_em"?: string | null,"conferida_por"?: string | null,"created_at"?: string,"created_by"?: string | null,"data"?: string | null,"data_fim"?: string | null,"descricao"?: string | null,"equipe"?: (string)[],"espaco_id": string,"especialidade": string,"excecao_justificativa"?: string | null,"exige_conferencia"?: boolean,"hora_fim"?: string | null,"hora_inicio"?: string | null,"id"?: string,"motivo_cancelamento"?: string | null,"periodo"?: string,"pessoa_id"?: string | null,"plano_id"?: string | null,"prioridade"?: string,"projeto_id"?: string | null,"servico_pago_em"?: string | null,"servico_pago_por"?: string | null,"status"?: string,"titulo": string,"updated_at"?: string,"valor_servico"?: number | null
                  }
                  Update: {
                    "cancelada_em"?: string | null,"concluida_em"?: string | null,"conferida_em"?: string | null,"conferida_por"?: string | null,"created_at"?: string,"created_by"?: string | null,"data"?: string | null,"data_fim"?: string | null,"descricao"?: string | null,"equipe"?: (string)[],"espaco_id"?: string,"especialidade"?: string,"excecao_justificativa"?: string | null,"exige_conferencia"?: boolean,"hora_fim"?: string | null,"hora_inicio"?: string | null,"id"?: string,"motivo_cancelamento"?: string | null,"periodo"?: string,"pessoa_id"?: string | null,"plano_id"?: string | null,"prioridade"?: string,"projeto_id"?: string | null,"servico_pago_em"?: string | null,"servico_pago_por"?: string | null,"status"?: string,"titulo"?: string,"updated_at"?: string,"valor_servico"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tarefas_conferida_por_fkey"
      columns: ["conferida_por"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_espaco_id_fkey"
      columns: ["espaco_id"]
isOneToOne: false
      referencedRelation: "espacos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_especialidade_fkey"
      columns: ["especialidade"]
isOneToOne: false
      referencedRelation: "especialidades"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_pessoa_id_fkey"
      columns: ["pessoa_id"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_plano_id_fkey"
      columns: ["plano_id"]
isOneToOne: false
      referencedRelation: "planos_manutencao"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_projeto_id_fkey"
      columns: ["projeto_id"]
isOneToOne: false
      referencedRelation: "projetos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_projeto_id_fkey"
      columns: ["projeto_id"]
isOneToOne: false
      referencedRelation: "resumo_projetos"
      referencedColumns: ["projeto_id"]
    },{
      foreignKeyName: "tarefas_servico_pago_por_fkey"
      columns: ["servico_pago_por"]
isOneToOne: false
      referencedRelation: "pessoas"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "resumo_projetos": {
                  Row: {
                    "feitas": number | null,"gasto": number | null,"projeto_id": string,"total": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "feitas"?: never,"gasto"?: never,"projeto_id"?: string | null,"total"?: never
                         }
                        Update: {
                           "feitas"?: never,"gasto"?: never,"projeto_id"?: string | null,"total"?: never
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "atualizar_meu_whatsapp":
{ Args: { "p_whatsapp": string }; Returns: undefined
                           },
"brl":
{ Args: { "v": number }; Returns: string
                           },
"codigos_pendentes":
{ Args: Record<PropertyKey, never>; Returns: {
              "codigo": string,"expira_em": string,"nome": string,"pessoa_id": string,"whatsapp": string
            }[]
                           },
"concluir_onboarding":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"conferir_codigo":
{ Args: { "p_hash": string,"p_pessoa": string }; Returns: string
                           },
"conferir_tarefa":
{ Args: { "p_obs"?: string,"p_ok": boolean,"p_tarefa": string }; Returns: undefined
                           },
"demo_restaurar":
{ Args: never; Returns: undefined
                           },
"conflitos_tarefa":
{ Args: { "p_data": string,"p_data_fim": string,"p_espaco": string,"p_fim": string,"p_ignorar"?: string,"p_ini": string,"p_periodo": string,"p_pessoa": string }; Returns: {
              "espaco_id": string,"tarefa_id": string,"tipo": string,"titulo": string
            }[]
                           },
"contatos_equipe":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"whatsapp": string
            }[]
                           },
"eh_equipe_adm":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"faixa":
{ Args: { "fim": string,"ini": string,"per": string }; Returns: unknown
                           },
"gerar_preventivas":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"minha_pessoa":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"modo_sistema":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"nao_consegui":
{ Args: { "p_motivo": string,"p_tarefa": string }; Returns: undefined
                           },
"nome_autor":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"notificar_papel":
{ Args: { "link"?: string,"papel": string,"texto": string }; Returns: undefined
                           },
"notificar_pessoa":
{ Args: { "link"?: string,"p": string,"texto": string }; Returns: undefined
                           },
"pagar_servico":
{ Args: { "p_tarefa": string }; Returns: undefined
                           },
"periodo_txt":
{ Args: { "fim": string,"ini": string,"per": string }; Returns: string
                           },
"reavaliar_tarefa":
{ Args: { "p_tarefa": string }; Returns: undefined
                           },
"registrar_erro":
{ Args: { "p_agente"?: string,"p_mensagem": string,"p_pilha"?: string,"p_rota"?: string,"p_versao"?: string }; Returns: undefined
                           },
"registrar_push":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"tem_papel":
{ Args: { "p": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
