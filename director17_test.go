package main

import (
	"encoding/json"
	"testing"
)

func TestStrictDirectorSchema(t *testing.T) {
	var schema map[string]any
	if err := json.Unmarshal([]byte(directorSchema), &schema); err != nil {
		t.Fatal(err)
	}
	var check func(string, map[string]any)
	check = func(path string, node map[string]any) {
		switch node["type"] {
		case "array":
			check(path+"[]", node["items"].(map[string]any))
		case "object":
			props := node["properties"].(map[string]any)
			required, _ := node["required"].([]any)
			keys := map[string]bool{}
			for _, k := range required {
				keys[k.(string)] = true
			}
			if len(required) != len(props) || node["additionalProperties"] != false {
				t.Errorf("%s is not a strict object", path)
			}
			for key, child := range props {
				if !keys[key] {
					t.Errorf("missing required key %s.%s", path, key)
				}
				check(path+"."+key, child.(map[string]any))
			}
		}
	}
	check("plan", schema)
}
