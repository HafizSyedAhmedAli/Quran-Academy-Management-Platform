Feature: Student progress

  Scenario: Teacher records Quran reading progress
    Given a teacher is authenticated
    And a student named "Bilal Qari" has a completed class
    When the teacher records Quran reading progress for surah 1 ayat 1 to 7 as "Completed"
    Then the progress overview for "Bilal Qari" shows "Al-Fatihah ayat 1-7: completed"

  Scenario: Parent sees progress but not the teacher's private note
    Given a teacher is authenticated
    And a student named "Mariam Qari" has a completed class with progress on surah 2 ayat 1 to 5 and teacher note "Needs makhraj practice"
    And a parent account is linked only to "Mariam Qari"
    When the parent logs in
    And the parent opens the page for "Mariam Qari"
    Then the parent sees progress "Al-Baqarah ayat 1-5: in progress"
    And the parent does not see "Needs makhraj practice"