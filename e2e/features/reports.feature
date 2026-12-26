Feature: Monthly reports

  Scenario: Teacher reviews and finalizes a monthly report, then downloads the PDF
    Given a teacher is authenticated
    And a student named "Hamid Raza" had a class last month
    When the teacher opens the report for last month for "Hamid Raza"
    And the teacher reviews every section, rates the month "A" and finalizes the report
    Then the finalized report can be downloaded as a PDF

  Scenario: Parent can download only their own child's report
    Given a teacher is authenticated
    And a student named "Own Child" has a finalized report for last month
    And a student named "Other Child" has a finalized report for last month
    And a parent account is linked only to "Own Child"
    When the parent logs in
    Then the parent can download the report for "Own Child"
    And the parent cannot download the report for "Other Child"