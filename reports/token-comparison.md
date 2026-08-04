# MCP tools/list size comparison

## Method

- Input: the complete tool array returned by `tools/list`.
- Serialization: `JSON.stringify(result.tools)` with no pretty-printing or omitted fields.
- Tokenizer: `deepseek-ai/DeepSeek-V3`, Hugging Face revision `e815299b0bcbac849fa540c768ef21845365c9eb`, loaded as `LlamaTokenizerFast`.
- Token settings: `add_special_tokens=False`.
- Saved inputs: `tools-list-before.json` and `tools-list-after.json` in this directory.

## Results

| Version | Tool count | JSON bytes | Characters | DeepSeek V3 tokens |
| --- | ---: | ---: | ---: | ---: |
| Before refactor | 27 | 60,176 | 59,620 | 14,806 |
| After overseas map metadata finalization | 4 | 5,788 | 5,788 | 1,395 |

The refactor reduces the default tool-list token count by 90.6%. The final result is 1,605 tokens below the 3,000-token acceptance ceiling.

The measurement includes every tool description and complete public `inputSchema`. No chart type was disabled, and no schema-query or inspection tool exists outside the measured list.
