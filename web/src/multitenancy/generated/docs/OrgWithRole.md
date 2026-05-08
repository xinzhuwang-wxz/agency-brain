
# OrgWithRole


## Properties

Name | Type
------------ | -------------
`id` | string
`name` | string
`slug` | string
`createdAt` | Date
`role` | [Role](Role.md)

## Example

```typescript
import type { OrgWithRole } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "name": null,
  "slug": null,
  "createdAt": null,
  "role": null,
} satisfies OrgWithRole

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as OrgWithRole
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


