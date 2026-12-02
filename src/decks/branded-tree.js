// 烙印的决策树（试用功能 tree，#52）：由 scripts/route-coverage.js（或 scripts/decision-tree.js）从路线数据、docs/opening-analysis.jsonl 和 docs/route-coverage.jsonl 生成，不手改；测试核对它等于重算的结果。
// 节点 { card, yes, no }：手里有这张卡（密码）走 yes，没有走 no；叶子 { route }：路线 id。口径和生成规则见 src/tree.js 文件头。问题的措辞覆盖在 branded-tree-text.js。
export const TREE = {
  "card": 1984618,
  "yes": {
    "card": 73819701,
    "yes": {
      "route": "white-albaz"
    },
    "no": {
      "route": "nadir-servant"
    }
  },
  "no": {
    "card": 55273560,
    "yes": {
      "card": 29948294,
      "yes": {
        "card": 73819701,
        "yes": {
          "route": "white-albaz"
        },
        "no": {
          "card": 68468459,
          "yes": {
            "card": 95515789,
            "yes": {
              "route": "high-spirits-any"
            },
            "no": {
              "route": "high-spirits-albaz"
            }
          },
          "no": {
            "card": 36637374,
            "yes": {
              "route": "white-saint"
            },
            "no": {
              "route": "high-spirits-any"
            }
          }
        }
      },
      "no": {
        "route": "white-saint"
      }
    },
    "no": {
      "card": 73819701,
      "yes": {
        "route": "white-albaz"
      },
      "no": {
        "card": 62962630,
        "yes": {
          "card": 29948294,
          "yes": {
            "card": 36637374,
            "yes": {
              "route": "aluber"
            },
            "no": {
              "card": 68468459,
              "yes": {
                "card": 95515789,
                "yes": {
                  "route": "high-spirits-any"
                },
                "no": {
                  "route": "high-spirits-albaz"
                }
              },
              "no": {
                "route": "high-spirits-any"
              }
            }
          },
          "no": {
            "card": 44362883,
            "yes": {
              "card": 25451383,
              "yes": {
                "route": "branded-fusion-aluber"
              },
              "no": {
                "route": "branded-fusion"
              }
            },
            "no": {
              "route": "aluber"
            }
          }
        },
        "no": {
          "card": 36637374,
          "yes": {
            "card": 44362883,
            "yes": {
              "route": "branded-fusion"
            },
            "no": {
              "route": "opening-aluber"
            }
          },
          "no": {
            "card": 29948294,
            "yes": {
              "card": 68468459,
              "yes": {
                "card": 25451383,
                "yes": {
                  "route": "high-spirits-shrouded"
                },
                "no": {
                  "card": 95515789,
                  "yes": {
                    "card": 42141493,
                    "yes": {
                      "route": "high-spirits-any"
                    },
                    "no": {
                      "route": "cartesia-albaz"
                    }
                  },
                  "no": {
                    "route": "high-spirits-albaz"
                  }
                }
              },
              "no": {
                "card": 25451383,
                "yes": {
                  "card": 44362883,
                  "yes": {
                    "route": "branded-fusion"
                  },
                  "no": {
                    "route": "high-spirits-shrouded"
                  }
                },
                "no": {
                  "route": "high-spirits-any"
                }
              }
            },
            "no": {
              "card": 44362883,
              "yes": {
                "route": "branded-fusion"
              },
              "no": {
                "route": "cartesia-albaz"
              }
            }
          }
        }
      }
    }
  }
};
