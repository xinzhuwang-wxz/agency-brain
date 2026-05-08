
# CreateCreatorRequest


## Properties

Name | Type
------------ | -------------
`handle` | string
`douyinUid` | string
`douyinUrl` | string
`category` | string
`notes` | string
`source` | string

## Example

```typescript
import type { CreateCreatorRequest } from ''

// TODO: Update the object below with actual values
const example = {
  "handle": null,
  "douyinUid": null,
  "douyinUrl": null,
  "category": null,
  "notes": null,
  "source": null,
} satisfies CreateCreatorRequest

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as CreateCreatorRequest
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


